/** Fallback for paths outside any locale (the proxy normally adds one). */
export default function GlobalNotFound() {
  return (
    <html lang="uz">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "4rem 1rem" }}>
        <h1>404</h1>
        <p>
          <a href="/uz">GoChance</a>
        </p>
      </body>
    </html>
  );
}
