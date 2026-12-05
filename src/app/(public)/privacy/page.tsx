export default function Privacy() {
  return (
    <div className="prose prose-slate max-w-3xl">
      <h1>Privacy and data protection</h1>
      <p>
        We collect the information needed to operate fellowship membership: name, email, phone, gender, campus,
        department, academic level, location and optional profile picture. Matric number is optional.
      </p>
      <p>
        Contact details and attendance records are restricted. Members can see appropriate profile information.
        Campus-restricted records are not available to administrators of the other campus unless a system-level
        permission is explicitly granted.
      </p>
      <p>
        Uploaded files are stored with Cloudinary through a server-side storage module. Private documents require
        authenticated access. We keep audit records for sensitive administrative actions and file uploads or deletions.
      </p>
      <p>
        Email is sent through the fellowship&apos;s Gmail account for initial operations. Credentials are server-side
        only and are never exposed to the browser.
      </p>
    </div>
  );
}
