import { AppServer } from './AppServer';
import { ServerConfig } from './config/ServerConfig';

new AppServer(ServerConfig.fromEnvironment()).start();
