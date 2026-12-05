import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  ManyToOne,
} from 'typeorm';

// Base Flight Template (doesn't change)
@Entity('flights')
export class Flight {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 10, unique: true })
  flightNumber: string; // e.g., "AA1234"

  @Column({ type: 'varchar', length: 100 })
  airline: string;

  @Column({ type: 'varchar', length: 100 })
  aircraft: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  airlineLogo?: string;

  @Column({ type: 'varchar', length: 3 })
  originAirport: string;

  @Column({ type: 'varchar', length: 3 })
  destinationAirport: string;

  @Column({ type: 'int' })
  totalCapacity: number;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => FlightSchedule, (schedule) => schedule.flight, {
    cascade: true,
  })
  schedules: FlightSchedule[];

  @OneToMany(() => FlightClassTemplate, (template) => template.flight, {
    cascade: true,
  })
  classTemplates: FlightClassTemplate[];

  @OneToMany(() => FlightRecurringPattern, (pattern) => pattern.flight, {
    cascade: true,
  })
  recurringPatterns: FlightRecurringPattern[];
}

// Flight Class Template (base pricing and capacity)
@Entity('flight_class_templates')
export class FlightClassTemplate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 20 })
  className: string; // "Economy", "Business", "First"

  @Column({ type: 'int' })
  capacity: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  basePrice: number;

  @ManyToOne(() => Flight, (flight) => flight.classTemplates, {
    onDelete: 'CASCADE',
  })
  flight: Flight;

  @Column()
  flightId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

// Recurring Schedule Pattern
@Entity('flight_recurring_patterns')
export class FlightRecurringPattern {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'time' })
  departureTime: string; // e.g., "10:30:00"

  @Column({ type: 'time' })
  arrivalTime: string; // e.g., "14:45:00"

  @Column({ type: 'simple-array' })
  daysOfWeek: string[]; // ["monday", "wednesday", "friday"] or ["daily"]

  @Column({ type: 'date' })
  effectiveFrom: Date; // Start date for this pattern

  @Column({ type: 'date', nullable: true })
  effectiveUntil?: Date;

  @Column({ type: 'varchar', length: 10, nullable: true })
  defaultGate?: string;

  @Column({ type: 'varchar', length: 10, nullable: true })
  defaultTerminal?: string;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @ManyToOne(() => Flight, (flight) => flight.recurringPatterns, {
    onDelete: 'CASCADE',
  })
  flight: Flight;

  @Column()
  flightId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

// Actual Flight Instance (specific date/time)
@Entity('flight_schedules')
export class FlightSchedule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'timestamp' })
  departureTime: Date;

  @Column({ type: 'timestamp' })
  arrivalTime: Date;

  @Column({ type: 'varchar', length: 20, default: 'scheduled' })
  status: string; // scheduled, boarding, departed, arrived, cancelled, delayed

  @Column({ type: 'varchar', length: 10, nullable: true })
  gate?: string; // e.g., "A12"

  @Column({ type: 'varchar', length: 10, nullable: true })
  terminal?: string;

  @Column({ type: 'uuid', nullable: true })
  recurringPatternId?: string; // Link to pattern if generated from one

  @ManyToOne(() => Flight, (flight) => flight.schedules, {
    onDelete: 'CASCADE',
  })
  flight: Flight;

  @Column()
  flightId: string;

  @OneToMany(
    () => FlightScheduleClass,
    (scheduleClass) => scheduleClass.schedule,
    { cascade: true },
  )
  classes: FlightScheduleClass[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

// Actual seat availability and pricing for specific flight instance
@Entity('flight_schedule_classes')
export class FlightScheduleClass {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 20 })
  className: string;

  @Column({ type: 'int' })
  capacity: number;

  @Column({ type: 'int' })
  availableSeats: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  currentPrice: number; // Can change based on demand

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  basePrice: number; // Original price

  @ManyToOne(() => FlightSchedule, (schedule) => schedule.classes, {
    onDelete: 'CASCADE',
  })
  schedule: FlightSchedule;

  @Column()
  scheduleId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
