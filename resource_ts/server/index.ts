import { TX_CONVARS } from 'txadmin-shared/neutral/resourceConvars';
import { fatalError } from './fatalError';

//Fatal error if not running inside FXServer, on the server side, in txAdmin server mode
//NOTE: entrypoint.js only loads this bundle in server mode, so this only fails if something else loads it
if (typeof globalThis.GetConvarBool !== 'function' || typeof globalThis.GetGameName !== 'function') {
    fatalError('服务器脚本必须在 FXServer 内运行。');
}
if (GetGameName() !== 'fxserver') {
    fatalError(`服务器脚本必须在服务端运行，但当前游戏名称为 '${GetGameName()}'。`);
}
if (!GetConvarBool(TX_CONVARS.serverMode, false)) {
    fatalError('服务器脚本必须由 txAdmin 启动的服务器运行。');
}

//NOTE: static imports run before the checks above, so everything that reads natives is loaded from here on
const serverState = require('./serverState') as typeof import('./serverState');

const printError = (message: string) => console.log(`^5[txAdmin]^1 ${message}^0`);


const loadMenuModules = () => {
    if (!serverState.MENU_ENABLED) return;
    require('./webpipe');
};

const loadServerModules = () => {
    require('./reportMemory'); //could be loaded after checking convars, but we need the setInterval due to unref bug

    // console.log(JSON.stringify(serverState));
    if (serverState.LUACOMHOST === 'invalid' || serverState.LUACOMTOKEN === 'invalid') {
        return printError('未找到 API Host 或 Pipe Token ConVar。如果未使用 txAdmin，请不要启动此资源。');
    }
    if (serverState.LUACOMTOKEN === 'removed') {
        return printError(`请不要重启 ${serverState.RESOURCE_NAME} 资源。`);
    }

    loadMenuModules();
};

loadServerModules();
