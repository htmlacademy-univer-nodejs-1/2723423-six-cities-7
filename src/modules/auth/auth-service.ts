import {randomBytes, randomUUID} from 'node:crypto';
import {injectable} from 'inversify';
import jwt from 'jsonwebtoken';
import {Types} from 'mongoose';

const SESSION_LIFETIME = 3600;

@injectable()
export class AuthService {
  private readonly signingKey = randomBytes(32);
  private readonly sessions = new Map<string, number>();

  public start(userId: Types.ObjectId): string {
    const now = Math.floor(Date.now() / 1000);
    for (const [id, expiresAt] of this.sessions) {
      if (expiresAt <= now) {
        this.sessions.delete(id);
      }
    }
    const id = randomUUID();
    const token = jwt.sign({}, this.signingKey, {subject: userId.toHexString(), jwtid: id, expiresIn: SESSION_LIFETIME});
    this.sessions.set(id, now + SESSION_LIFETIME);
    return token;
  }

  public read(token: string): {id: string; userId: Types.ObjectId} | undefined {
    try {
      const payload = jwt.verify(token, this.signingKey, {algorithms: ['HS256']});
      if (typeof payload !== 'string' && payload.jti && payload.sub && this.sessions.has(payload.jti)) {
        return {id: payload.jti, userId: new Types.ObjectId(payload.sub)};
      }
    } catch (error) {
      if (!(error instanceof jwt.JsonWebTokenError)) {
        throw error;
      }
    }
    return undefined;
  }

  public end(id: string): void {
    this.sessions.delete(id);
  }
}
