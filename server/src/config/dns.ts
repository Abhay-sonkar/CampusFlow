import dns from 'dns';
import { env } from './env';

// Only for networks that cannot resolve Atlas SRV records: DNS_SERVERS=8.8.8.8,1.1.1.1
if (env.DNS_SERVERS) dns.setServers(env.DNS_SERVERS.split(',').map((s) => s.trim()));
