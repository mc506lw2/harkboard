// Next.js 服务启动时执行一次：把 Webhook 重试队列跑起来，
// 这样容器重启后没发完的投递不用等新事件也能继续。
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startWebhookWorker } = await import("./lib/webhooks");
    startWebhookWorker();
  }
}
