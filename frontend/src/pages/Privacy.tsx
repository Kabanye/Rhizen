import LegalLayout from "../components/LegalLayout";

export default function Privacy() {
  return (
    <LegalLayout
      title="Privacy Policy"
      subtitle="What RHIZEN collects, why, and how you control it."
      updated="December 2026"
    >
      <p>
        We keep this plain: RHIZEN collects only what it needs to identify
        crops, detect disease, and save your history. Nothing is sold, and
        nothing is shared beyond what is described below.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Account details</strong> — your email address, optional
          username, and the first and last name you provide on registration.
        </li>
        <li>
          <strong>Uploaded photographs</strong> — the images you submit on
          Identify Crop and Detect Disease.
        </li>
        <li>
          <strong>Analysis records</strong> — the predicted label, confidence
          score, status, and timestamps for each upload.
        </li>
        <li>
          <strong>Activity log</strong> — sign-ins, profile updates, password
          changes, and analyses. Used to give you your history and to support
          auditing.
        </li>
      </ul>

      <h2>Why we process it</h2>
      <p>
        Your photographs are sent to an external vision-language model to
        produce the prediction you see in the app. Account details and
        analysis records are stored so your history and profile work. Activity
        events support security and auditing.
      </p>

      <h2>Who can see it</h2>
      <ul>
        <li>
          <strong>You</strong> — your own analyses, history, and activity log
          are visible in your account.
        </li>
        <li>
          <strong>Administrators</strong> — for support and moderation, admins
          can see accounts and analyses, including records you have deleted
          from your own history. Deleted records can be recovered or
          permanently erased by an administrator.
        </li>
        <li>
          <strong>AI provider</strong> — the photograph is sent to the model
          provider to generate the prediction. Requests are not used for
          training by RHIZEN.
        </li>
      </ul>

      <h2>Data retention and deletion</h2>
      <p>
        When you delete an analysis from your history, the record is removed
        from your view immediately. It remains in the database until an
        administrator permanently erases it. You can request complete account
        deletion through your administrator.
      </p>

      <h2>What we do not collect</h2>
      <p>
        RHIZEN does not collect device location, does not track you across
        other sites, and does not use analytics or advertising SDKs. No
        cookies are set by the application itself.
      </p>

      <h2>Contact</h2>
      <p>
        For privacy questions or account deletion requests, contact your RHIZEN
        administrator.
      </p>
    </LegalLayout>
  );
}