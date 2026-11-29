import { BloodBag } from './BmArt'

export function AccountIntro({ title, summary }: { title: string; summary: string }) {
  return <section className="account-intro">
    <div>
      <h1>{title}</h1>
      <p>{summary}</p>
    </div>
    <div className="account-illustration" aria-hidden="true"><BloodBag /></div>
  </section>
}
