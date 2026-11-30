# Contributing

Thank you for looking. This is a small piece with a narrow aim: a year of predicted tides as a thing of beauty. Ideas, bug reports and pull requests are welcome inside that aim.

## Start here

- **Found something wrong?** Open an issue with the [bug form](https://github.com/BirchDesignLab/yearOfTheTides/issues/new/choose). Say which place and year, and what device.
- **Have an idea?** Use the feature form. It asks the three questions below; answer them and the idea is easy to weigh.
- **Want to see what is open?** The [project board](https://github.com/users/BirchDesignLab/projects/5) shows everything, including the calls still to be made.

## House rules

Every change is held to these.

1. **Free to run.** No paid services, no keys, no server, no scheduled job. If an idea adds upkeep, say how much.
2. **Beauty, not warning.** Nothing near flooding, surge, alerts or safety. These are predictions of the astronomical tide and the page says so.
3. **It holds up on a phone.** Do not assume a strong graphics card. A fallback must still look good.
4. **No build step, no dependencies.** Plain ES modules. Libraries are vendored in `app/vendor/`.

## The words

Anything a visitor reads follows the same rules:

- Predictions, not measurements. Wind, weather and rivers move the real water too.
- Not for navigation.
- Say when heights are exaggerated or printed to their own range.
- Credit NOAA CO-OPS with the station id and the date fetched.
- No em dashes, no emoji, no person named.

## Making a change

```
node scripts/serve.mjs app 5174    # the site at http://localhost:5174/
node --test                        # unit tests
node scripts/check-copy.mjs
node scripts/ci/smoke.mjs          # the real page in headless Chrome, desktop and phone
```

Needs Node 24 or newer and, for the last one, Chrome. Nothing to install.

Branch off `main`, open a pull request, and put `Closes #n` in it if it settles an issue. CI runs four checks on every pull request (code and copy, tide accuracy against NOAA, phone download budget, the real page in Chrome); each writes its result to the run's summary page. Look at the change in a browser at desktop and phone size before asking for review.

One-off scripts (data builds, probes, fixes) are committed under `scripts/` with a header comment saying what they did and why. See [scripts/README.md](scripts/README.md).

## Licence

MIT. By contributing you agree your contribution is released under the same licence.
