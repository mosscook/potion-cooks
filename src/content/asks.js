// Asking for a brew (sim/asks.js): tapping an empty drink at the Counter or the Launcher asks the Brew station for it.
//   ttl: seconds an ask stays up unless that drink is brewed first (tapping again starts it over)
//   again: seconds of quiet before tapping the same empty drink rings the brewer again
//   max: asks at once (the oldest goes); brewor: how much more the Brewor bot wants an asked drink (sim/crew.js)
// The sim reads them as balance.asks (merged into BALANCE through content/features.js). First guesses.
export const ASKS = { ttl: 45, again: 6, max: 4, brewor: 6 };
