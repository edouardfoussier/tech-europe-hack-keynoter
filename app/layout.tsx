import "./globals.css";

export const metadata = {
  title: "Keynoter",
  description: "Generate demo videos for GitHub projects, automatically",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
