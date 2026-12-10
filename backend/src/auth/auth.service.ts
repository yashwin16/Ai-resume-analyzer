import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import { LoginDto } from './dto/login.dto';
import { SignupDto } from './dto/signup.dto';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

interface UserRow extends UserProfile {
  passwordHash: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  async signup(dto: SignupDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.db.query<{ id: string }>(
      'SELECT id FROM users WHERE email = $1',
      [normalizedEmail],
    );

    if (existing.rows.length > 0) {
      throw new ConflictException('An account with this email already exists');
    }

    const id = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const createdAt = new Date().toISOString();
    const name = dto.name.trim();

    await this.db.query(
      `INSERT INTO users (id, name, email, password_hash, created_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, name, normalizedEmail, passwordHash, createdAt],
    );

    const user: UserProfile = { id, name, email: normalizedEmail, createdAt };
    const accessToken = this.signToken(user);

    return { accessToken, user };
  }

  async login(dto: LoginDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const result = await this.db.query<UserRow>(
      `SELECT id, name, email, password_hash AS "passwordHash", created_at AS "createdAt"
       FROM users
       WHERE email = $1`,
      [normalizedEmail],
    );

    const row = result.rows[0];
    if (!row) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await bcrypt.compare(dto.password, row.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const user: UserProfile = {
      id: row.id,
      name: row.name,
      email: row.email,
      createdAt: row.createdAt,
    };
    const accessToken = this.signToken(user);

    return { accessToken, user };
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const result = await this.db.query<UserProfile>(
      `SELECT id, name, email, created_at AS "createdAt"
       FROM users
       WHERE id = $1`,
      [userId],
    );

    const row = result.rows[0];
    if (!row) {
      throw new UnauthorizedException('User not found');
    }

    return row;
  }

  private signToken(user: { id: string; email: string; name: string }) {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      name: user.name,
    });
  }
}
