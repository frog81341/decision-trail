# Privacy

Decision Trail runs entirely on Atlassian Forge.

- It reads Jira issue descriptions, comments and linked issues **as the signed-in user**, only while that user opens the panel or invokes the Rovo action.
- It stores only what a user pins or records as a decision (decision text, reason, author name, Jira issue key, timestamp) in Forge Key-Value Store for the installing site.
- It makes no external network requests and sends no data to the app author or any third party. It contains no analytics.
- Uninstalling the app removes its Forge storage.

Contact: frog3688@proton.me
