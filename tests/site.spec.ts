import { registerPages } from './pages';
import { siteServers } from './servers';

for (const server of siteServers) registerPages(server);
