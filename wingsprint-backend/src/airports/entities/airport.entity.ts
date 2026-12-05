import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('airports')
export class Airport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 3, unique: true })
  code: string; // IATA code (e.g., "JFK", "LAX")

  @Column({ type: 'varchar', length: 4, unique: true, nullable: true })
  icaoCode?: string; // ICAO code (e.g., "KJFK")

  @Column({ type: 'varchar', length: 200 })
  name: string; // Airport name

  @Column({ type: 'varchar', length: 100 })
  city: string; // City name

  @Column({ type: 'varchar', length: 100 })
  country: string; // Country name

  @Column({ type: 'varchar', length: 3, nullable: true })
  countryCode?: string; // ISO country code (e.g., "USA")

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: true })
  latitude?: number;

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: true })
  longitude?: number;

  @Column({ type: 'varchar', length: 50, nullable: true })
  timezone?: string; // e.g., "America/New_York"

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
