# marcus (working name)

A backpack clip that warns hikers about what they can't see behind them or hear, using AI that runs on the device. For hikers anywhere, including visually and hearing-impaired hikers.

We're building the simulation website first. **Finished by 4 January 2027.**

- **What we're building:** [PRD](docs/prd/PRD-marcus.md)
- **Why we chose this design:** [decision records](docs/adr)
- **See the idea:** open the [website](https://seedlign.github.io/mARCUSai/). Pick a real video, and a real AI finds people and animals in it while the 3D hiker acts out the result. The other situations are scripted. The code is in [site](site), and it updates when `main` changes.
- **How we made the AI models:** [the story and the results](docs/models.md)
- **Whose work we use:** [credits and licences](docs/credits.md)

## Working on a ticket

1. Pick your ticket from the project board and move it to In Progress.
2. Make a branch from `main`: `feat/<ticket number>-<short-name>`.
3. Open a pull request with `Part of #<ticket number>`. One teammate checks it, then it merges. A ticket can have as many pull requests as it needs, from anyone.
4. Merging doesn't close the ticket. The lead closes it by hand when every box under "Finished when" is ticked.
5. Note what you did, what AI did, and what you decided. We need this for the process log.
