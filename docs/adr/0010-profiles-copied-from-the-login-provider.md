# Profiles are copied from the login provider on every sign-in

Until now noteit stored nothing personal about a user: only a login identity, the provider's id for them. So agents couldn't address the user by name, and the web app's user menu showed a placeholder. Now each user has a **profile**: a display name, a handle, a public email and an avatar URL, which noteit copies from the login provider every time they sign in, through the browser or an agent client. For GitHub, the display name is the account's `name`, or its `login` when no name is set; the handle is `login`; the email is `email`; and the avatar URL is `avatar_url`.

- **Copied on every sign-in, never edited.** `LoginProvider.identify` returns the profile with the identity, so every login provider supplies one. `SignIn` carries it to the `LoginIdentity` aggregate, which records `ProfileCopied` on the first sign-in and whenever the profile differs from the last one copied. A rename at the provider reaches noteit at the next sign-in. There is no command or screen to edit a profile.
- **Read per user.** The `UserProfile` view keeps the latest profile copied for each user, and `WhoAmI` returns it when there is one.
- **The email is copied only when it is public.** GitHub's `/user` reply sets `email` only when the user made one public, and otherwise it is `null`; noteit copies it as it comes, so the profile's email is `null` for a user who keeps theirs private. noteit doesn't request the `user:email` scope, which would reveal private emails: it would add a scope to the consent screen and a second call on every sign-in, and a user who keeps their email private at the provider should find it private in noteit too.
- **The avatar is hotlinked.** noteit stores the provider's URL, and the browser loads the image from the provider. The web app shows the user's initials until the image loads, or if it fails.

## Considered Options

- **Store nothing and ask the provider on each read**: it needs a provider token that noteit doesn't keep after sign-in.
- **Let users edit their profile in noteit**: more to build, and a second source of truth that drifts from the provider. Rejected while the provider's name and avatar are enough.
- **Copy the avatar image into R2**: it would survive the provider changing or dropping the URL, but it adds storage, a copy step on sign-in and more personal data to hold. Rejected for hotlinking.
- **Request the `user:email` scope to get every user's email**: rejected for the reasons above. The public email, when there is one, is enough to show who is signed in.
- **Carry the profile in each agent's token**: an agent's token would freeze the profile from when that agent signed in, and the browser sign-in would need its own copy. Rejected for one copy per user.

## Consequences

- noteit now holds personal data from the login provider: a name, a handle, a public email and an avatar URL per user, recorded in the login identity's events. Deleting a user's data has to cover them.
- A user who signed up before profiles has none until they next sign in. Likewise, a profile copied before handles and emails were added lacks them until the next sign-in, which records `ProfileCopied` again because the profile differs; stored events and views decode without them. The web app's user menu shows the display name where the handle would be until then. An agent's token isn't renewed by this, so an agent that keeps using an old token doesn't refresh the profile; the next sign-in through any client does.
- The provider learns when the web app shows a user's avatar, since the browser fetches it from there.
- The view can lag a sign-in by a moment, so the first `WhoAmI` right after signing in may still answer with the previous profile, or none.
