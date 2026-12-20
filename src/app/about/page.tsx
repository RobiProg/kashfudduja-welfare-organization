import type { Metadata } from 'next';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getCmsSeoMetadata } from '@/lib/seo';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return getCmsSeoMetadata('/about', {
    title: 'About Us - Kashfudduja Welfare Organization',
    description:
      'Learn about the mission, vision, history, and core values of Kashfudduja Welfare Organization.',
  });
}

export default async function AboutPage() {
  const [contents, coreValues, teamMembers, settingsRows] = await Promise.all([
    prisma.siteContent.findMany({
      where: { isActive: true, key: { in: ['mission', 'vision', 'about_history'] } },
    }).catch(() => []),
    prisma.coreValue.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }).catch(() => []),
    prisma.teamMember.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }).catch(() => []),
    prisma.settings.findMany({
      where: { key: { in: ['org_address', 'org_phone', 'org_email'] } },
    }).catch(() => []),
  ]);

  const getContent = (key: string, fallback: string) => {
    const found = contents.find((c) => c.key === key);
    return (found?.content as { text?: string } | undefined)?.text || fallback;
  };

  const settingsMap = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));

  return (
    <div className="public-theme flex flex-col">
      <section className="border-b bg-secondary py-14 lg:py-20">
        <div className="container mx-auto px-4 max-w-5xl">
          <h1 className="text-4xl sm:text-5xl font-semibold text-foreground mb-4">About Kashfudduja Welfare</h1>
          <p className="text-lg text-muted-foreground max-w-[62ch] leading-relaxed">
            {getContent(
              'about_history',
              'Founded by dedicated community members in Dhaka, Kashfudduja Welfare Organization brings together monthly member contributions, general donations, and ring-fenced Zakat funds under a transparent financial ledger.'
            )}
          </p>
        </div>
      </section>

      <section className="py-14 lg:py-16 bg-background border-b">
        <div className="container mx-auto px-4 max-w-5xl grid md:grid-cols-2 gap-10">
          <div className="border-t-2 border-primary pt-5 space-y-2.5">
            <h2 className="text-2xl font-semibold text-foreground">Our Mission</h2>
            <p className="text-muted-foreground leading-relaxed">
              {getContent(
                'mission',
                'Kashfudduja Welfare Organization is committed to serving humanity with compassion through relief, education, healthcare, and Shariah-compliant Zakat stewardship.'
              )}
            </p>
          </div>
          <div className="border-t-2 border-[#C98A2C] pt-5 space-y-2.5">
            <h2 className="text-2xl font-semibold text-foreground">Our Vision</h2>
            <p className="text-muted-foreground leading-relaxed">
              {getContent(
                'vision',
                'A compassionate, self-reliant society where families live with dignity, children learn safely, and charitable giving is accountable down to every taka.'
              )}
            </p>
          </div>
        </div>
      </section>

      <section className="py-14 lg:py-16 bg-secondary border-b">
        <div className="container mx-auto px-4 max-w-5xl space-y-12">
          <div>
            <h2 className="text-3xl font-semibold text-foreground mb-6">Core Values</h2>
            <div className="grid md:grid-cols-3 gap-6">
              {coreValues.length > 0 ? (
                coreValues.map((val) => (
                  <div key={val.id} className="rounded-xl border bg-card p-6 space-y-2">
                    <h3 className="text-lg font-semibold text-foreground">{val.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{val.description}</p>
                  </div>
                ))
              ) : (
                <>
                  <div className="rounded-xl border bg-card p-6 space-y-2">
                    <h3 className="text-lg font-semibold">Compassion</h3>
                    <p className="text-sm text-muted-foreground">Serving every family with empathy and respect.</p>
                  </div>
                  <div className="rounded-xl border bg-card p-6 space-y-2">
                    <h3 className="text-lg font-semibold">Transparency</h3>
                    <p className="text-sm text-muted-foreground">Maintaining an append-only ledger across every fund.</p>
                  </div>
                  <div className="rounded-xl border bg-card p-6 space-y-2">
                    <h3 className="text-lg font-semibold">Shariah Stewardship</h3>
                    <p className="text-sm text-muted-foreground">Distributing Zakat strictly under eligible Asnaf categories.</p>
                  </div>
                </>
              )}
            </div>
          </div>

          {teamMembers.length > 0 && (
            <div>
              <h2 className="text-3xl font-semibold text-foreground mb-6">Governance and Team</h2>
              <div className="grid md:grid-cols-3 gap-6">
                {teamMembers.map((member) => (
                  <div key={member.id} className="rounded-xl border bg-card p-6 space-y-1.5">
                    <h3 className="text-lg font-semibold text-foreground">{member.name}</h3>
                    <p className="text-sm font-medium text-primary">{member.role}</p>
                    {member.bio && (
                      <p className="text-sm text-muted-foreground leading-relaxed pt-1">{member.bio}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="py-14 lg:py-16 bg-background">
        <div className="container mx-auto px-4 max-w-5xl flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-4">
            <h2 className="text-3xl font-semibold text-foreground">Contact Information</h2>
            <dl className="grid sm:grid-cols-3 gap-6 text-sm">
              <div>
                <dt className="text-muted-foreground">Address</dt>
                <dd className="font-medium text-foreground mt-0.5">{settingsMap.org_address || 'Dhaka, Bangladesh'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Phone</dt>
                <dd className="font-medium text-foreground mt-0.5">{settingsMap.org_phone || '+880 XXXXXXXXXX'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Email</dt>
                <dd className="font-medium text-foreground mt-0.5">{settingsMap.org_email || 'info@kashfudduja.org'}</dd>
              </div>
            </dl>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Button asChild>
              <Link href="/donate">Donate now</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/membership/apply">Apply for membership</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
