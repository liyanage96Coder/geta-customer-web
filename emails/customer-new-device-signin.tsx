import { Box, Button, H, Layout, Line, P, v } from './lib/ui';

export default function CustomerNewDeviceSignin() {
  return (
    <Layout preview="A new device signed in to your Geta account.">
      <H>New sign-in to your account</H>
      <P>Hi {v('firstName')}, your Geta account was just used to sign in on a new device.</P>
      <Box>
        <Line label="Device" value={v('device')} />
        <Line label="When" value={`${v('signedInAt')} (Sri Lanka time)`} />
      </Box>
      <P>If this was you, there is nothing to do.</P>
      <P muted>
        If it was not you, open your account and choose <b>Sign out everywhere</b>. Every device will need a new code sent to your number.
      </P>
      <Button href={`${v('appUrl')}/account`}>Sign out everywhere</Button>
    </Layout>
  );
}
