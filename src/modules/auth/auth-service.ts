import {randomBytes} from 'node:crypto';
import {injectable} from 'inversify';
import {Types} from 'mongoose';

const SESSION_LIFETIME_MS = 60 * 60 * 1000;

type StoredSession = {
  userId: Types.ObjectId;
  expiresAt: number;
};

export type Session = {
  token: string;
  userId: Types.ObjectId;
};

@injectable()
export class AuthService {
  private readonly sessions = new Map<string, StoredSession>();

  public start(userId: Types.ObjectId): string {
    const now = Date.now();
    for (const [token, session] of this.sessions) {
      if (session.expiresAt <= now) {
        this.sessions.delete(token);
      }
    }

    const token = randomBytes(32).toString('base64url');
    this.sessions.set(token, {userId, expiresAt: now + SESSION_LIFETIME_MS});
    return token;
  }

  public read(token: string): Session | undefined {
    const session = this.sessions.get(token);
    if (!session) {
      return undefined;
    }
    if (session.expiresAt <= Date.now()) {
      this.end(token);
      return undefined;
    }
    return {token, userId: session.userId};
  }

  public end(token: string): void {
    this.sessions.delete(token);
  }
}
