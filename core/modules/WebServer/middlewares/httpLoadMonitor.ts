const modulename = 'WebServer:PacketDropper';
import consoleFactory from '@lib/console';
import getProcessMemory from '@lib/host/getProcessMemory';
const console = consoleFactory(modulename);

//Config
const RPM_CHECK_INTERVAL = 800; //multiples of 100 only
const HIGH_LOAD_RPM = 15_000;
const HEAP_PCT_LIMIT = 90;
const REQ_BLOCKER_DURATION = 60; //seconds

//Vars
let reqCounter = 0;
let lastCheckTime = Date.now();
let isUnderHighLoad = false;
let acceptRequests = true;

/**
 * Protects txAdmin against a massive HTTP load, no matter the source of the requests.
 * It will print warnings if the server is under high load and block requests if heap is almost full.
 */
const checkHttpLoad = () => {
    if (!acceptRequests) return false;

    //Check RPM
    reqCounter++;
    if (reqCounter >= RPM_CHECK_INTERVAL) {
        reqCounter = 0;
        const now = Date.now();
        const elapsedMs = now - lastCheckTime;
        lastCheckTime = now;
        const requestsPerMinute = Math.ceil((RPM_CHECK_INTERVAL / elapsedMs) * 60_000);

        if (requestsPerMinute > HIGH_LOAD_RPM) {
            isUnderHighLoad = true;
            console.warn(`txAdmin 正承受高 HTTP 负载：约 ${Math.round(requestsPerMinute / 1000)}k 请求/分钟。`);
        } else {
            isUnderHighLoad = false;
            // console.debug(`${requestsPerMinute.toLocaleString()} rpm`);
        }
    }

    //Every 100 requests if under high load
    if (isUnderHighLoad && reqCounter % 100 === 0) {
        const { heapUsed, heapLimit, heapPct } = getProcessMemory();
        // console.debug(heapPct.toFixed(2) + '% heap');
        if (heapPct > HEAP_PCT_LIMIT) {
            console.majorMultilineError([
                `Node.js 的 V8 引擎堆内存即将耗尽：${heapPct.toFixed(2)}%（${heapUsed}/${heapLimit}）`,
                `为防止崩溃，接下来 ${REQ_BLOCKER_DURATION} 秒内所有 HTTP 请求都将被阻止。`,
                '请确保已正确配置防火墙和/或带速率限制的反向代理。',
                '如需支持，可加入 https://discord.gg/txAdmin。'
            ]);
            //Resetting counter
            reqCounter = 0;

            //Blocking requests + setting a timeout to unblock
            acceptRequests = false;
            setTimeout(() => {
                acceptRequests = true;
                console.warn('HTTP 请求现已恢复允许。');
            }, REQ_BLOCKER_DURATION * 1000);
        }
    }

    return acceptRequests;
};

export default checkHttpLoad;
