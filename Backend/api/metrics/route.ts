import { getGpuMetrics } from '@/lib/hardware-service';

export async function GET() {
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
        async start(controller) {
            const sendMetrics = async () => {
                const metrics = await getGpuMetrics();
                const data = `data: ${JSON.stringify(metrics)}\n\n`;
                controller.enqueue(encoder.encode(data));
            };

            // Send initial metrics
            await sendMetrics();

            // Set up interval for updates
            const interval = setInterval(sendMetrics, 2000);

            // Clean up on close
            // Note: In a real App Router API route, you'd handle cleanup via the signal
        },
    });

    return new Response(stream, {
        headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
        },
    });
}
