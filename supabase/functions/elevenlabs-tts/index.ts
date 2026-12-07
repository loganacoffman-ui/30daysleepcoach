// Voice input and playback are retired. Older clients may still call this route.
// Never read or forward the request body, and never contact ElevenLabs.
Deno.serve(() => new Response(null, { status: 410 }));
