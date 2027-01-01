import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { HydratedDocument } from 'mongoose';
import { IUser, User } from '../models/User';
import { ApiError } from '../utils/ApiError';
import { hashToken, signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { LoginInput, RegisterInput } from '../validators/auth.schema';

export function toPublicUser(user: HydratedDocument<IUser>) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    branch: user.branch,
    year: user.year,
    skills: user.skills,
  };
}

const MAX_SESSIONS = 5;
// Two tabs can refresh at the same moment; within this window the loser is refused but not treated as theft
const REUSE_GRACE_MS = 10_000;

function sign(user: HydratedDocument<IUser>, sid: string) {
  const payload = { sub: user._id.toString(), role: user.role };
  return { accessToken: signAccessToken(payload), refreshToken: signRefreshToken({ ...payload, sid }) };
}

async function startSession(user: HydratedDocument<IUser>) {
  const sid = crypto.randomUUID();
  const tokens = sign(user, sid);
  await User.updateOne(
    { _id: user._id },
    {
      $push: {
        sessions: {
          $each: [{ sid, hash: hashToken(tokens.refreshToken), rotatedAt: new Date() }],
          $slice: -MAX_SESSIONS,
        },
      },
    },
  );
  return tokens;
}

export async function registerUser(input: RegisterInput) {
  const existing = await User.findOne({ email: input.email });
  if (existing) throw new ApiError(409, 'Email already registered');

  // Role is always STUDENT here. Never trust a role sent by the client.
  const user = await User.create({ ...input, role: 'STUDENT' });
  const tokens = await startSession(user);
  return { user: toPublicUser(user), ...tokens };
}

export async function loginUser({ email, password }: LoginInput) {
  const user = await User.findOne({ email }).select('+password');
  // Same message for both cases so attackers can't tell which emails exist
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  const tokens = await startSession(user);
  return { user: toPublicUser(user), ...tokens };
}

export async function refreshSession(refreshToken: string) {
  const invalid = () => new ApiError(401, 'Invalid refresh token');
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw invalid();
  }
  const { sid } = payload;
  const user = await User.findById(payload.sub).select('+sessions');
  const session = user?.sessions.find((s) => s.sid === sid);
  if (!user || !sid || !session) throw invalid();

  const oldHash = hashToken(refreshToken);
  const tokens = sign(user, sid);
  // Atomic rotation: matches only while the presented token is still the current one
  const rotated = await User.updateOne(
    { _id: user._id, sessions: { $elemMatch: { sid, hash: oldHash } } },
    {
      $set: {
        'sessions.$.hash': hashToken(tokens.refreshToken),
        'sessions.$.prevHash': oldHash,
        'sessions.$.rotatedAt': new Date(),
      },
    },
  );
  if (rotated.modifiedCount === 1) return tokens;

  const justRotated = session.prevHash === oldHash && Date.now() - session.rotatedAt.getTime() < REUSE_GRACE_MS;
  const rotatingNow = session.hash === oldHash; // another request won the race between our read and write
  // An old token replayed later means it was copied: end that session
  if (!justRotated && !rotatingNow) await User.updateOne({ _id: user._id }, { $pull: { sessions: { sid } } });
  throw invalid();
}

export async function logoutUser(refreshToken?: string) {
  if (!refreshToken) return;
  try {
    const { sub, sid } = verifyRefreshToken(refreshToken);
    if (sid) await User.updateOne({ _id: sub }, { $pull: { sessions: { sid } } });
  } catch {
    // Token already invalid: nothing to revoke
  }
}
