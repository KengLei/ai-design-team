export default function Page() {
  return (
    <main style={{ maxWidth: 720 }}>
      <h1>AI Design Team — Publisher</h1>
      <p>
        Worker for the <code>social-publisher</code> Skill. POST a publish job to{" "}
        <code>/api/publish</code>, or run a local payload with{" "}
        <code>npm run publish:run -- examples/threads-image.json</code>.
      </p>
      <p>Set <code>DRY_RUN=true</code> in your env to validate payloads without hitting Meta.</p>
    </main>
  );
}
