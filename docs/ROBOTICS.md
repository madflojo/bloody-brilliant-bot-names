# Robotics theme

Robotics is an opt-in alternative to TechBro Rap. Choose a bot trait or
**Surprise me**. The generator combines traits with five distinct surnames
from the reference pool. Traits describe bots. The references imply no
affiliation or endorsement.

In the CLI, use `botnames --theme robotics [trait]`. Omit the trait or
enter `surprise` for a mix. Presets are Sleepy, Nimble, Curious, Steady,
and Zippy. The CLI trims surrounding whitespace, ignores case, and writes
five LF-terminated UTF-8 names. Invalid input exits 2 with a correction on
stderr and empty stdout.

The browser retains the last successful theme, selection, seed, and roll
for rerolls. Changing themes or submitting invalid input clears the names
and reroll state. Once the page loads, both themes generate offline.

## Reference pool

| Surname | Connection |
| --- | --- |
| Asimov | Isaac Asimov wrote influential robot fiction featuring the fictional Three Laws of Robotics. [Penguin Random House](https://www.penguinrandomhouse.com/books/5681/i-robot-by-isaac-asimov/) |
| Breazeal | Cynthia Breazeal helped pioneer social robotics and developed Kismet. [MIT News](https://news.mit.edu/2001/kismet) |
| Brooks | Rodney Brooks led robotics research and founded Rethink Robotics. [NIST](https://www.nist.gov/news-events/news/2014/06/robotics-pioneer-joins-nist-advisory-committee) |
| Čapek | Karel Čapek introduced the word “robot” to audiences through his play *R.U.R.* [Czech Embassy](https://mzv.gov.cz/beijing/en/culture_and_sports/the_word_robot_originated_in_czechia_new.html) |
| Devol | George Devol patented the programmable design behind the Unimate industrial robot. [Association for Advancing Automation](https://www.automate.org/robotics/engelberger/joseph-engelberger-unimate) |
| Engelberger | Joseph Engelberger worked with Devol to develop the Unimate industrial robot. [Association for Advancing Automation](https://www.automate.org/robotics/engelberger/tribute-to-joseph-engelberger) |
| Raibert | Marc Raibert founded Boston Dynamics and researched dynamically moving robots. [Robotics and AI Institute](https://rai-inst.com/about/leadership/marc-raibert/) |
| Rus | Daniela Rus made recognized contributions to distributed and autonomous robotics. [MIT CSAIL](https://www.csail.mit.edu/news/rus-wins-2023-ieee-robotics-and-automation-award) |

## Selector and Wasm contract

The selector takes five consecutive positions along a stride of one or
three in the eight-surname ring. The widened seed-plus-roll sum sets the
start. Both strides traverse the ring, and shifting the start changes
which five surnames are selected. This also holds when the 32-bit roll
wraps, since the ring length divides 2³². Surprise me rotates through
the five bundled traits. A preset repeats the selected trait.

The additive `bot_generate_robotics` export uses the same input and
output spans, seed, roll, and limits as `bot_generate`. Pass `surprise`
or a preset. Invalid or malformed input returns `-1`. An undersized
output returns `-2`. Either error leaves the output buffer untouched.
