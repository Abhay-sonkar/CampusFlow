import dns from 'dns';

// Workaround for local networks that cannot resolve Atlas SRV records
dns.setServers(['8.8.8.8', '1.1.1.1']);
