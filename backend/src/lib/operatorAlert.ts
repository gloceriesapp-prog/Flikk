// logger.error only reaches Sentry when the line carries an `err`
// (lib/logger.ts). Used for states that must reach a person, not only sit in
// the log. The name is the Sentry issue title, so each kind groups on its own.
export class OperatorAlert extends Error {
  constructor(message: string) { super(message); this.name = 'OperatorAlert'; }
}
