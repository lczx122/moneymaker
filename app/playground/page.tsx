import type { Metadata } from 'next';
import Playground from './playground-client';

export const metadata: Metadata = {
  title: 'Playground',
  description: 'Build your OGSmith image URL live: pick a template, type your title, copy the URL.',
};

export default function PlaygroundPage() {
  return (
    <main className="container">
      <Playground />
    </main>
  );
}
