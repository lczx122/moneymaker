import Tracker from './tracker';

export default function Home() {
  return (
    <main>
      <header className="hero container">
        <h1>
          Watch the market, <em>calmly</em>.
        </h1>
        <p>
          A quiet place for your tickers. Add the symbols you care about, note what you hold, and let the rest of
          the noise go. No account, no API keys — everything stays in your browser.
        </p>
      </header>
      <Tracker />
    </main>
  );
}
