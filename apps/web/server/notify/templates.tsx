import 'server-only';
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text, render } from '@react-email/components';

// React Email templates (architecture: "Resend + React Email"). Light only, brand colours, no images, no
// tracking. Content rules (Notifications): a neutral line and a safe deep link; never a score or an answer.

const C = { plum: '#48283F', ivory: '#FAF6F3', surface: '#FFFDFB', muted: '#634E5B', line: '#E6D6D3' };
const font = "'Plus Jakarta Sans', 'Segoe UI', system-ui, -apple-system, sans-serif";

function Shell({ preview, children }: { preview: string; children: React.ReactNode }) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: C.ivory, fontFamily: font, color: C.plum, margin: 0, padding: '24px 0' }}>
        <Container style={{ backgroundColor: C.surface, border: `1px solid ${C.line}`, borderRadius: 16, padding: 32, maxWidth: 480 }}>
          <Text style={{ fontFamily: "Newsreader, Georgia, serif", fontSize: 24, margin: '0 0 16px' }}>ErosIQ</Text>
          {children}
          <Text style={{ color: C.muted, fontSize: 13, marginTop: 24 }}>You’re getting this because you use ErosIQ. It never contains your answers or results.</Text>
        </Container>
      </Body>
    </Html>
  );
}

export function OtpEmail({ otp }: { otp: string }) {
  return (
    <Shell preview={`${otp} is your ErosIQ code`}>
      <Text style={{ fontSize: 17, margin: 0 }}>Your ErosIQ code is</Text>
      <Heading as="h1" style={{ fontSize: 32, letterSpacing: 6, margin: '8px 0' }}>
        {otp}
      </Heading>
      <Text style={{ color: C.muted, fontSize: 15 }}>It works for 5 minutes. If you didn’t ask for this, you can ignore this email.</Text>
    </Shell>
  );
}

export function StatusEmail({ line, link }: { line: string; link: string }) {
  return (
    <Shell preview={line}>
      <Text style={{ fontSize: 17 }}>{line}</Text>
      <Section style={{ margin: '16px 0' }}>
        <Button href={link} style={{ backgroundColor: C.plum, color: C.ivory, padding: '12px 22px', borderRadius: 999, fontWeight: 600, textDecoration: 'none' }}>
          Open ErosIQ
        </Button>
      </Section>
    </Shell>
  );
}

export async function renderEmail(el: React.ReactElement): Promise<{ html: string; text: string }> {
  return { html: await render(el), text: await render(el, { plainText: true }) };
}
