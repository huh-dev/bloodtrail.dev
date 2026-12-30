# Security

bloodtrail records what people do, so please report a weakness in private: [open a private report on GitHub](https://github.com/huh-dev/bloodtrail.dev/security/advisories/new), and not a public issue. Say which version it is and how to make it happen.

What matters most:

- something that is typed, marked with `data-trail-mask` or `data-trail-block`, or otherwise said to be left out, and is sent anyway
- a way to watch, change or delete recordings without `authorize` saying yes
- a recording that can run code in the dashboard or the player

Fixes go into the latest version.
