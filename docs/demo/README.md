# README demo

`docs/images/demo.webp` is recorded by a script, not by hand. To record it again, with Docker running and internet access (packages are installed in the build):

```bash
docs/demo/record.sh
```

The script builds the last commit (uncommitted changes are not included), serves the production build inside a container, plays the story in `record.mjs` with Playwright, overwrites `docs/images/demo.webp`, and removes its container and image. It publishes no ports and does not open the public site.

- **Data.** Only the application's own demo data (_Load demo data_), generated for a fixed date so that every recording shows the same entries.
- **Time.** The clock is moved forward twice, by 25 and by 20 minutes; the captions say so.
- **What is not part of the application:** the dark caption strip and the orange ring that marks a tap (`recorder.mjs`).
- `DOCKER_BUILD_FLAGS` and `DOCKER_RUN_FLAGS` are passed to Docker, for example to limit it on a shared machine.
