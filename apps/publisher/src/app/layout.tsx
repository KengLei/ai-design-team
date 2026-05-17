export const metadata = {
  title: "AI Design Team — Publisher",
  description: "Minimal worker that executes social-publisher Skill payloads.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, padding: 24 }}>{children}</body>
    </html>
  );
}
