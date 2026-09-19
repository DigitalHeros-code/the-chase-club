import { liveBus } from '../../../lib/liveBus';

// Server-Sent Events stream: every connected browser tab holds one of these
// open and gets pushed a { type } message the instant an admin action
// changes events, runner approvals, or the next-run setting — no polling.
export const dynamic = 'force-dynamic';

export async function GET() {
  const encoder = new TextEncoder();
  let onUpdate;
  let heartbeat;

  const stream = new ReadableStream({
    start(controller) {
      onUpdate = (payload) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };
      liveBus.on('update', onUpdate);

      controller.enqueue(encoder.encode(': connected\n\n'));
      heartbeat = setInterval(() => {
        controller.enqueue(encoder.encode(': ping\n\n'));
      }, 25000);
    },
    cancel() {
      clearInterval(heartbeat);
      liveBus.off('update', onUpdate);
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive'
    }
  });
}
