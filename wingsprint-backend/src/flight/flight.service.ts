import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  CreateFlightDto,
  CreateFlightScheduleDto,
  CreateRecurringPatternDto,
  GenerateSchedulesDto,
} from './dto/create-flight.dto';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Flight,
  FlightClassTemplate,
  FlightSchedule,
  FlightScheduleClass,
  FlightRecurringPattern,
} from './entities/flight.entity';
import { Repository } from 'typeorm';

@Injectable()
export class FlightService {
  private readonly logger = new Logger(FlightService.name);

  constructor(
    @InjectRepository(Flight) private readonly flightRepo: Repository<Flight>,
    @InjectRepository(FlightRecurringPattern)
    private readonly recurringPatternRepo: Repository<FlightRecurringPattern>,
    @InjectRepository(FlightSchedule)
    private readonly scheduleRepo: Repository<FlightSchedule>,
    @InjectRepository(FlightScheduleClass)
    private readonly scheduleClassRepo: Repository<FlightScheduleClass>,
  ) {}
  async createFlight(dto: CreateFlightDto) {
    const flight = new Flight();
    flight.flightNumber = dto.flightNumber;
    flight.airline = dto.airline;
    flight.aircraft = dto.aircraft;
    flight.airlineLogo = dto.airlineLogo;
    flight.originAirport = dto.originAirport;
    flight.destinationAirport = dto.destinationAirport;
    flight.totalCapacity = dto.totalCapacity;

    flight.classTemplates = dto.classTemplates.map((ct) => {
      const template = new FlightClassTemplate();
      template.className = ct.className;
      template.capacity = ct.capacity;
      template.basePrice = ct.basePrice;
      return template;
    });

    return await this.flightRepo.save(flight);
  }
  // Create recurring pattern
  async createRecurringPattern(dto: CreateRecurringPatternDto) {
    const pattern = this.recurringPatternRepo.create({
      flightId: dto.flightId,
      departureTime: dto.departureTime,
      arrivalTime: dto.arrivalTime,
      daysOfWeek: dto.daysOfWeek,
      effectiveFrom: new Date(dto.effectiveFrom),
      effectiveUntil: dto.effectiveUntil
        ? new Date(dto.effectiveUntil)
        : undefined,
      defaultGate: dto.defaultGate,
      defaultTerminal: dto.defaultTerminal,
    });

    return await this.recurringPatternRepo.save(pattern);
  }

  // Generate schedules from recurring pattern
  async generateSchedulesFromPattern(dto: GenerateSchedulesDto) {
    const pattern = await this.recurringPatternRepo.findOne({
      where: { id: dto.recurringPatternId },
      relations: ['flight', 'flight.classTemplates'],
    });

    if (!pattern) {
      throw new Error('Pattern not found');
    }

    const generateUntil = new Date(dto.generateUntil);
    const startDate = new Date(pattern.effectiveFrom);
    const endDate = pattern.effectiveUntil
      ? new Date(
          Math.min(pattern.effectiveUntil.getTime(), generateUntil.getTime()),
        )
      : generateUntil;

    const schedules: FlightSchedule[] = [];
    const currentDate = new Date(startDate);

    while (currentDate <= endDate) {
      const dayName = currentDate
        .toLocaleDateString('en-US', { weekday: 'long' })
        .toLowerCase();
      // Check if this day should have a flight
      if (
        pattern.daysOfWeek.includes('daily') ||
        pattern.daysOfWeek.includes(dayName)
      ) {
        // Check if schedule already exists for this date
        const existingSchedule = await this.scheduleRepo.findOne({
          where: {
            flightId: pattern.flightId,
            departureTime: this.combineDateAndTime(
              currentDate,
              pattern.departureTime,
            ),
          },
        });

        if (!existingSchedule) {
          const schedule = new FlightSchedule();
          schedule.flightId = pattern.flightId;
          schedule.departureTime = this.combineDateAndTime(
            currentDate,
            pattern.departureTime,
          );
          schedule.arrivalTime = this.combineDateAndTime(
            currentDate,
            pattern.arrivalTime,
          );
          schedule.gate = pattern.defaultGate;
          schedule.terminal = pattern.defaultTerminal;
          schedule.status = 'scheduled';
          schedule.recurringPatternId = pattern.id;

          // Create schedule classes from flight class templates
          schedule.classes = pattern.flight.classTemplates.map((template) => {
            const scheduleClass = new FlightScheduleClass();
            scheduleClass.className = template.className;
            scheduleClass.capacity = template.capacity;
            scheduleClass.availableSeats = template.capacity;
            scheduleClass.basePrice = template.basePrice;
            scheduleClass.currentPrice = template.basePrice;
            return scheduleClass;
          });

          schedules.push(schedule);
        }
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }

    // Batch save all schedules
    return await this.scheduleRepo.save(schedules);
  }

  // Helper to combine date and time
  private combineDateAndTime(date: Date, time: string): Date {
    const [hours, minutes, seconds] = time.split(':').map(Number);
    const combined = new Date(date);
    combined.setHours(hours, minutes, seconds || 0, 0);
    return combined;
  }

  // Schedule a single flight for specific date (one-off)
  async scheduleFlightInstance(dto: CreateFlightScheduleDto) {
    // Get flight template with class templates
    const flight = await this.flightRepo.findOne({
      where: { id: dto.flightId },
      relations: ['classTemplates'],
    });

    const schedule = new FlightSchedule();
    schedule.flightId = dto.flightId;
    schedule.departureTime = new Date(dto.departureTime);
    schedule.arrivalTime = new Date(dto.arrivalTime);
    schedule.gate = dto.gate;
    schedule.terminal = dto.terminal;
    schedule.status = 'scheduled';

    // Create schedule classes from templates
    schedule.classes = flight!.classTemplates.map((template) => {
      const scheduleClass = new FlightScheduleClass();
      scheduleClass.className = template.className;
      scheduleClass.capacity = template.capacity;
      scheduleClass.availableSeats = template.capacity;
      scheduleClass.basePrice = template.basePrice;

      // Check for price override
      const override = dto.priceOverrides?.find(
        (o) => o.className === template.className,
      );
      scheduleClass.currentPrice = override?.price || template.basePrice;

      return scheduleClass;
    });

    return await this.scheduleRepo.save(schedule);
  }

  // Get all active recurring patterns for a flight
  async getFlightPatterns(flightId: string) {
    return this.recurringPatternRepo.find({
      where: { flightId, isActive: true },
      order: { effectiveFrom: 'ASC' },
    });
  }

  // Delete/deactivate a pattern (won't delete existing schedules)
  async deactivatePattern(patternId: string) {
    await this.recurringPatternRepo.update(patternId, { isActive: false });
  }

  private normalizeDate(date: Date): { start: Date; end: Date } {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);

    const end = new Date(date);
    end.setHours(23, 59, 59, 999);

    return { start, end };
  }

  async findAvailableFlights(
    origin: string,
    destination: string,
    departureDate: Date | string,
  ) {
    const parsedDate =
      typeof departureDate === 'string'
        ? new Date(departureDate)
        : departureDate;

    const { start: startOfDay, end: endOfDay } = this.normalizeDate(parsedDate);
    const dayName = parsedDate
      .toLocaleDateString('en-US', { weekday: 'long' })
      .toLowerCase();

    this.logger.debug(
      `Searching flights ${origin}->${destination} on ${parsedDate.toISOString()} (${dayName})`,
    );

    // First, try to find actual schedules
    const schedules = await this.scheduleRepo
      .createQueryBuilder('schedule')
      .leftJoinAndSelect('schedule.flight', 'flight')
      .leftJoinAndSelect('schedule.classes', 'classes')
      .leftJoinAndSelect('flight.recurringPatterns', 'recurringPatterns')
      .where('flight.originAirport = :origin', { origin })
      .andWhere('flight.destinationAirport = :destination', { destination })
      .andWhere('schedule.departureTime >= :startDate', {
        startDate: startOfDay,
      })
      .andWhere('schedule.departureTime <= :endDate', { endDate: endOfDay })
      .andWhere('schedule.status = :status', { status: 'scheduled' })
      .orderBy('schedule.departureTime', 'ASC')
      .getMany();

    if (schedules.length > 0) {
      this.logger.debug(`Found ${schedules.length} scheduled flights`);
      return schedules;
    }

    // No schedules found, search using recurring patterns
    this.logger.debug('No schedules found, searching recurring patterns...');

    const flights = await this.flightRepo
      .createQueryBuilder('flight')
      .leftJoinAndSelect('flight.classTemplates', 'classTemplates')
      .leftJoinAndSelect('flight.recurringPatterns', 'recurringPatterns')
      .where('flight.originAirport = :origin', { origin })
      .andWhere('flight.destinationAirport = :destination', { destination })
      .andWhere('flight.isActive = :isActive', { isActive: true })
      .getMany();

    const availableFlights = flights
      .map((flight) => {
        const matchingPattern = flight.recurringPatterns.find((pattern) => {
          if (!pattern.isActive) return false;

          const effectiveFrom = new Date(pattern.effectiveFrom);
          const effectiveUntil = pattern.effectiveUntil
            ? new Date(pattern.effectiveUntil)
            : null;

          const isWithinDateRange =
            effectiveFrom <= parsedDate &&
            (!effectiveUntil || effectiveUntil >= parsedDate);

          const matchesDay =
            pattern.daysOfWeek.includes('daily') ||
            pattern.daysOfWeek.includes(dayName);

          return isWithinDateRange && matchesDay;
        });

        if (!matchingPattern) return null;

        return {
          // id: `virtual-${flight.id}-${parsedDate.toISOString().split('T')[0]}`,
          // flight: {
          id: flight.id,
          flightNumber: flight.flightNumber,
          airline: flight.airline,
          airlineLogo: flight.airlineLogo,
          aircraft: flight.aircraft,
          originAirport: flight.originAirport,
          destinationAirport: flight.destinationAirport,
          totalCapacity: flight.totalCapacity,
          recurringPatterns: [matchingPattern],
          classTemplates: flight.classTemplates.map((template) => ({
            id: `virtual-${template.id}`,
            className: template.className,
            capacity: template.capacity,
            availableSeats: template.capacity,
            basePrice: template.basePrice,
            currentPrice: template.basePrice,
          })),
          // },
          // departureTime: this.combineDateAndTime(parsedDate, matchingPattern.departureTime),
          // arrivalTime: this.combineDateAndTime(parsedDate, matchingPattern.arrivalTime),
          // gate: matchingPattern.defaultGate,
          // terminal: matchingPattern.defaultTerminal,
          // status: 'scheduled',
          // classes: flight.classTemplates.map(template => ({
          //   id: `virtual-${template.id}`,
          //   className: template.className,
          //   capacity: template.capacity,
          //   availableSeats: template.capacity,
          //   basePrice: template.basePrice,
          //   currentPrice: template.basePrice,
          // })),
        };
      })
      .filter((flight) => flight !== null);

    this.logger.debug(
      `Found ${availableFlights.length} flights from recurring patterns`,
    );

    return availableFlights;
  }

  // Update seat availability after booking
  async bookSeats(scheduleId: string, className: string, seats: number) {
    const scheduleClass = await this.scheduleClassRepo.findOne({
      where: { scheduleId, className },
    });
    if (!scheduleClass) {
      throw new NotFoundException('Schedule class not found');
    }
    if (scheduleClass.availableSeats < seats) {
      throw new Error('Not enough seats available');
    }

    scheduleClass.availableSeats -= seats;
    const occupancyRate =
      1 - scheduleClass.availableSeats / scheduleClass.capacity;
    if (occupancyRate > 0.8) {
      scheduleClass.currentPrice = Number(scheduleClass.basePrice) * 1.5;
    } else if (occupancyRate > 0.6) {
      scheduleClass.currentPrice = Number(scheduleClass.basePrice) * 1.3;
    }

    return await this.scheduleClassRepo.save(scheduleClass);
  }
  async findAll() {
    return await this.flightRepo.find({
      relations: ['classTemplates', 'schedules', 'recurringPatterns'],
    });
  }

  // Find flight by ID with all relations
  async findById(id: string) {
    const flight = await this.flightRepo.findOne({
      where: { id },
      relations: ['classTemplates', 'schedules', 'recurringPatterns'],
    });

    if (!flight) {
      throw new NotFoundException(`Flight with ID ${id} not found`);
    }

    return flight;
  }

  // Seed sample flight data
  async seedSampleData() {
    // Check if data already exists
    const existingFlights = await this.flightRepo.count();
    if (existingFlights > 0) {
      return { message: 'Sample data already exists', count: existingFlights };
    }

    const sampleFlights = [
      {
        flightNumber: 'EK215',
        airline: 'Emirates',
        aircraft: 'Airbus A380',
        airlineLogo: 'assets/emirates.png',
        originAirport: 'JFK',
        destinationAirport: 'IST',
        totalCapacity: 500,
        classTemplates: [
          { className: 'Economy', capacity: 380, basePrice: 240 },
          { className: 'Business', capacity: 80, basePrice: 650 },
          { className: 'First', capacity: 40, basePrice: 1200 },
        ],
        recurringPattern: {
          departureTime: '12:00:00',
          arrivalTime: '18:30:00',
          daysOfWeek: ['monday', 'wednesday', 'friday', 'sunday'],
        },
      },
      {
        flightNumber: 'AA100',
        airline: 'American Airlines',
        aircraft: 'Boeing 777-300ER',
        airlineLogo: 'assets/emirates.png',
        originAirport: 'JFK',
        destinationAirport: 'LAX',
        totalCapacity: 350,
        classTemplates: [
          { className: 'Economy', capacity: 270, basePrice: 180 },
          { className: 'Business', capacity: 60, basePrice: 450 },
          { className: 'First', capacity: 20, basePrice: 900 },
        ],
        recurringPattern: {
          departureTime: '08:00:00',
          arrivalTime: '11:30:00',
          daysOfWeek: ['daily'],
        },
      },
      {
        flightNumber: 'UA456',
        airline: 'United Airlines',
        aircraft: 'Boeing 787-9',
        airlineLogo: 'assets/emirates.png',
        originAirport: 'LAX',
        destinationAirport: 'JFK',
        totalCapacity: 290,
        classTemplates: [
          { className: 'Economy', capacity: 220, basePrice: 195 },
          { className: 'Business', capacity: 50, basePrice: 480 },
          { className: 'First', capacity: 20, basePrice: 950 },
        ],
        recurringPattern: {
          departureTime: '14:30:00',
          arrivalTime: '22:45:00',
          daysOfWeek: ['daily'],
        },
      },
      {
        flightNumber: 'DL789',
        airline: 'Delta Air Lines',
        aircraft: 'Airbus A350-900',
        airlineLogo: 'assets/emirates.png',
        originAirport: 'ATL',
        destinationAirport: 'LHR',
        totalCapacity: 306,
        classTemplates: [
          { className: 'Economy', capacity: 236, basePrice: 520 },
          { className: 'Business', capacity: 50, basePrice: 1800 },
          { className: 'First', capacity: 20, basePrice: 3500 },
        ],
        recurringPattern: {
          departureTime: '18:00:00',
          arrivalTime: '07:30:00',
          daysOfWeek: ['monday', 'tuesday', 'thursday', 'saturday'],
        },
      },
      {
        flightNumber: 'BA178',
        airline: 'British Airways',
        aircraft: 'Boeing 777-200ER',
        airlineLogo: 'assets/emirates.png',
        originAirport: 'LHR',
        destinationAirport: 'JFK',
        totalCapacity: 280,
        classTemplates: [
          { className: 'Economy', capacity: 200, basePrice: 480 },
          { className: 'Business', capacity: 60, basePrice: 1650 },
          { className: 'First', capacity: 20, basePrice: 3200 },
        ],
        recurringPattern: {
          departureTime: '10:30:00',
          arrivalTime: '13:45:00',
          daysOfWeek: ['daily'],
        },
      },
      {
        flightNumber: 'TK1',
        airline: 'Turkish Airlines',
        aircraft: 'Boeing 787-9 Dreamliner',
        airlineLogo: 'assets/emirates.png',
        originAirport: 'IST',
        destinationAirport: 'JFK',
        totalCapacity: 300,
        classTemplates: [
          { className: 'Economy', capacity: 230, basePrice: 420 },
          { className: 'Business', capacity: 50, basePrice: 1500 },
          { className: 'First', capacity: 20, basePrice: 2800 },
        ],
        recurringPattern: {
          departureTime: '22:00:00',
          arrivalTime: '03:30:00',
          daysOfWeek: ['daily'],
        },
      },
      {
        flightNumber: 'LH400',
        airline: 'Lufthansa',
        aircraft: 'Airbus A380',
        airlineLogo: 'assets/emirates.png',
        originAirport: 'FRA',
        destinationAirport: 'JFK',
        totalCapacity: 509,
        classTemplates: [
          { className: 'Economy', capacity: 399, basePrice: 450 },
          { className: 'Business', capacity: 80, basePrice: 1700 },
          { className: 'First', capacity: 30, basePrice: 4000 },
        ],
        recurringPattern: {
          departureTime: '11:00:00',
          arrivalTime: '14:00:00',
          daysOfWeek: ['daily'],
        },
      },
      {
        flightNumber: 'SQ21',
        airline: 'Singapore Airlines',
        aircraft: 'Airbus A350-900ULR',
        airlineLogo: 'assets/emirates.png',
        originAirport: 'SIN',
        destinationAirport: 'JFK',
        totalCapacity: 161,
        classTemplates: [
          { className: 'Economy', capacity: 94, basePrice: 850 },
          { className: 'Business', capacity: 67, basePrice: 3500 },
        ],
        recurringPattern: {
          departureTime: '23:55:00',
          arrivalTime: '05:30:00',
          daysOfWeek: ['monday', 'wednesday', 'friday'],
        },
      },
    ];

    const createdFlights: Flight[] = [];
    const today = new Date();
    const sixMonthsLater = new Date();
    sixMonthsLater.setMonth(sixMonthsLater.getMonth() + 6);

    for (const flightData of sampleFlights) {
      // Create Base Flight with class templates
      const flight = new Flight();
      flight.flightNumber = flightData.flightNumber;
      flight.airline = flightData.airline;
      flight.aircraft = flightData.aircraft;
      flight.airlineLogo = flightData.airlineLogo;
      flight.originAirport = flightData.originAirport;
      flight.destinationAirport = flightData.destinationAirport;
      flight.totalCapacity = flightData.totalCapacity;

      flight.classTemplates = flightData.classTemplates.map((ct) => {
        const template = new FlightClassTemplate();
        template.className = ct.className;
        template.capacity = ct.capacity;
        template.basePrice = ct.basePrice;
        return template;
      });

      const savedFlight = await this.flightRepo.save(flight);

      // Create recurring pattern
      const pattern = this.recurringPatternRepo.create({
        flightId: savedFlight.id,
        departureTime: flightData.recurringPattern.departureTime,
        arrivalTime: flightData.recurringPattern.arrivalTime,
        daysOfWeek: flightData.recurringPattern.daysOfWeek,
        effectiveFrom: today,
        effectiveUntil: sixMonthsLater,
        defaultGate: `A${Math.floor(Math.random() * 50) + 1}`,
        defaultTerminal: `T${Math.floor(Math.random() * 4) + 1}`,
        isActive: true,
      });

      await this.recurringPatternRepo.save(pattern);
      createdFlights.push(savedFlight);
    }

    return {
      message: 'Sample data created successfully',
      flightsCreated: createdFlights.length,
      flights: createdFlights.map((f) => ({
        id: f.id,
        flightNumber: f.flightNumber,
        airline: f.airline,
        route: `${f.originAirport} → ${f.destinationAirport}`,
      })),
    };
  }
}
