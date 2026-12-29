import { Application } from '../models/Application';
import { Booking } from '../models/Booking';
import { Bookmark } from '../models/Bookmark';
import { Complaint } from '../models/Complaint';
import { Department } from '../models/Department';
import { Notice } from '../models/Notice';
import { Notification } from '../models/Notification';
import { Opportunity } from '../models/Opportunity';
import { Resource } from '../models/Resource';
import { User } from '../models/User';

// Run once at startup, before any traffic: the unique indexes are what stop double bookings
// and duplicate notifications, and text search fails without its index.
export async function initIndexes() {
  const models = [
    Application,
    Booking,
    Bookmark,
    Complaint,
    Department,
    Notice,
    Notification,
    Opportunity,
    Resource,
    User,
  ];
  await Promise.all(models.map((m) => m.init()));
}
