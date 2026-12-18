import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';

export default function AboutPage() {
  return (
    <div className="container mx-auto px-4 py-12 max-w-4xl">
      <h1 className="text-3xl font-bold mb-8">About Us</h1>

      <section className="mb-12">
        <h2 className="text-2xl font-semibold mb-4">Our Mission</h2>
        <p className="text-muted-foreground leading-relaxed">
          Kashfudduja Welfare Organization is committed to serving humanity with compassion and dedication.
          We strive to uplift underprivileged communities through sustainable development programs,
          emergency relief, education initiatives, and healthcare support.
        </p>
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-semibold mb-4">Our Vision</h2>
        <p className="text-muted-foreground leading-relaxed">
          A world where every individual has access to basic necessities, quality education,
          and healthcare regardless of their socioeconomic background.
        </p>
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-semibold mb-4">Our History</h2>
        <p className="text-muted-foreground leading-relaxed">
          Founded with the vision of creating lasting positive change, Kashfudduja Welfare Organization
          has been serving communities for years. Our work spans across multiple sectors including
          education, healthcare, disaster relief, and social welfare.
        </p>
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-semibold mb-4">Core Values</h2>
        <div className="grid md:grid-cols-3 gap-6">
          <Card>
            <CardContent className="p-6">
              <h3 className="text-xl font-semibold mb-2">Compassion</h3>
              <p className="text-muted-foreground">We serve with empathy and kindness.</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <h3 className="text-xl font-semibold mb-2">Transparency</h3>
              <p className="text-muted-foreground">We maintain full financial transparency.</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <h3 className="text-xl font-semibold mb-2">Integrity</h3>
              <p className="text-muted-foreground">We uphold the highest ethical standards.</p>
            </CardContent>
          </Card>
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-semibold mb-4">Contact Us</h2>
        <div className="grid md:grid-cols-3 gap-6">
          <Card>
            <CardContent className="p-6 text-center">
              <h3 className="text-xl font-semibold mb-2">Address</h3>
              <p className="text-muted-foreground">Dhaka, Bangladesh</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6 text-center">
              <h3 className="text-xl font-semibold mb-2">Phone</h3>
              <p className="text-muted-foreground">+880 XXXXXXXXXX</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6 text-center">
              <h3 className="text-xl font-semibold mb-2">Email</h3>
              <p className="text-muted-foreground">info@kashfudduja.org</p>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}