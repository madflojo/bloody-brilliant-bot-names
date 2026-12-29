# Project principles

## A name can stand alone or tell you the job

A general roll can give you **Bun**, **Bao**, or **Bobby**. A name can be
short, memorable, or funny on its own. It needs no job or backstory.

A roll for a specific job makes a stronger promise. Someone familiar with
the work should see the connection on first read, without an explanation
of the joke. **The Ghost Sees Dead Processes** fits monitoring.
**The Boggart Tagged It Urgent** fits ticket triage. A name that works on its
own but has no clear connection to the job belongs in the general pool.

Review against the actual job. Monitoring spots problems, incident
response handles outages, and triage sorts incoming work. Similar words can
have different meanings across themes. The name should fit the job the
theme offers.

## Make it fun to name a bot

Names should sound natural aloud and feel comfortable in a work chat.
Favor specific images, a good sound, or a punchline people get quickly.
A theme should have an identity people can recognize from a sample roll.
Five results should give people a real choice. Review sample rolls as
well as individual names so repeated punchlines and minor variants are
easy to spot.

## Use the catalog to earn variety

Generate plenty of drafts, keep the raw batches local, and ship only picks
that pass editorial review for the pool they enter. Automated checks count
distinct names and verify that the compiled catalogs match their sources.
Editorial review judges job fit, humor, and sound.

A supported job cue needs at least **ten** distinct reviewed names. An
alias shares its canonical cue's pool. Food & Beverage and Polite
Monsters & Cryptids each require at least **100** distinct reviewed general
names. Add a cue when its pool clears the bar. Each roll returns five
distinct names. Reroll gives the user a different set when an alternative
exists.

## Make the generator easy to trust

Give the CLI and website the same naming rules and approved catalog.
Generation runs locally and works offline once the browser assets load.
Keep job words and generated names on the device.

If the user leaves an optional cue blank, give them a general roll. If a
cue has no reviewed pool, make any fallback clear. Keep reroll tied to the
last submitted choice, even when the user edits the field first.

## Check before shipping

- For catalog changes, read the names aloud and review representative
  cue-free, matched-cue, and reroll examples where the theme supports them.
  Ask whether a cued joke would still fit if it moved to a neighboring job.
- For generator or interface changes, check the experience on the CLI and
  website. Exercise offline rolls, fallback, keyboard access, and five
  distinct results where the change affects them.
