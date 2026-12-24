import { Link } from "react-router-dom";
import { useTitle } from "../lib/words";

function PrivacyPage() {
  useTitle("Privacy");
  return (
    <article className="words">
      <h1>Privacy</h1>
      <p className="lead">MusicART has no ads and no trackers, and does not sell or share what you save here.</p>
      <section>
        <h2>What anyone can see</h2>
        <ul>
          <li>Your name, the line about yourself, and your gallery</li>
          <li>Every print, with its rating, mood, date and favourite song</li>
          <li>Notes you set to Everyone</li>
          <li>Who you follow and who follows you</li>
          <li>Your four favourites, your comments, and lists you set to Everyone</li>
          <li>How many people liked a print. Only its owner is told who.</li>
        </ul>
      </section>
      <section>
        <h2>What stays private</h2>
        <ul>
          <li>Your email. It is only used to log in, and is never shown.</li>
          <li>Your password. It is stored scrambled, so nobody can read it, including us.</li>
          <li>Notes and lists you set to Only me, and albums you save for later</li>
          <li>Who you block, and which comments you report. The other person is not told.</li>
          <li>Club prints, until your club finishes the album. Only members can see a club.</li>
        </ul>
        <p>Private notes are hidden from other people, but they are not encrypted. Do not use them for secrets.</p>
      </section>
      <section>
        <h2>Where it is kept</h2>
        <p>
          The site runs on Vercel and the database on MongoDB Atlas, in Mumbai. Like most hosts, they briefly log visits, including IP
          addresses, to keep the service running. Album covers and song
          previews load straight from Apple, and photos of artists from Wikimedia, so they can see that your browser asked for them.
        </p>
        <p>
          If you use Google to sign in, Google knows you signed in here, and tells us your name, email and an account number. We keep the email and
          the number. Google’s button only loads on the sign-up, log-in and settings pages.
        </p>
        <p>
          Players from Spotify, YouTube and Apple Music only load when you press their name on an album’s page. From then on, that company’s own
          privacy rules cover what you do in its player.
        </p>
        <p>
          MusicART uses YouTube API Services to find an album’s songs on YouTube. It sends YouTube the names of the album and artist, and nothing about
          you. By using the YouTube player you agree to <a href="https://www.youtube.com/t/terms">YouTube’s Terms of Service</a>, and{" "}
          <a href="https://policies.google.com/privacy">Google’s Privacy Policy</a> covers what Google collects.
        </p>
        <p>
          Your browser remembers that you are signed in, any prints or favourites you picked before signing up, and which music app you like to use. MusicART sets no
          advertising cookies.
        </p>
      </section>
      <section>
        <h2>Taking it back</h2>
        <p>
          <Link to="/settings">Settings</Link> lets you download everything or delete your account. Deleting is immediate and removes your prints,
          notes, lists, likes, comments, saved albums, follows and club places. Pictures other people have already saved or shared are out of our reach.
        </p>
      </section>
    </article>
  );
}

export default PrivacyPage;
