import Dashboard from './dashboard';

export default function Home() {
  return (
    <main>
      <header className="hero container">
        <h1>
          Serenity <em>Signal</em>
        </h1>
        <p>
          Every post from <strong>@aleabitoreddit</strong>, read so you don&apos;t have to: sentiment, tickers,
          timing, engagement — always up to date, refreshed automatically.
        </p>
      </header>
      <Dashboard />
    </main>
  );
}
