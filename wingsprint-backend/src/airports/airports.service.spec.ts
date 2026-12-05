import { Repository } from 'typeorm';
import { AirportsService } from './airports.service';
import { Airport } from './entities/airport.entity';

/** Records every SQL fragment handed to the query builder. */
function recordingQueryBuilder(rows: Partial<Airport>[] = []) {
  const sql: string[] = [];
  const params: Record<string, unknown> = {};
  const qb: Record<string, jest.Mock> = {};
  const chain = (name: string) => (fragment?: unknown, p?: unknown) => {
    if (typeof fragment === 'string') sql.push(`${name}:${fragment}`);
    if (p && typeof p === 'object') Object.assign(params, p);
    return qb;
  };
  for (const m of [
    'where',
    'andWhere',
    'addSelect',
    'orderBy',
    'addOrderBy',
    'limit',
  ]) {
    qb[m] = jest.fn(chain(m));
  }
  qb.setParameters = jest.fn((p: Record<string, unknown>) => {
    Object.assign(params, p);
    return qb;
  });
  qb.getMany = jest.fn().mockResolvedValue(rows);
  return { qb, sql, params };
}

describe('AirportsService', () => {
  let repo: jest.Mocked<Pick<Repository<Airport>, 'createQueryBuilder'>>;
  let service: AirportsService;

  beforeEach(() => {
    repo = { createQueryBuilder: jest.fn() };
    service = new AirportsService(repo as unknown as Repository<Airport>);
  });

  describe('search', () => {
    it('never interpolates the search text into SQL (regression: S1 SQL injection)', async () => {
      const { qb, sql, params } = recordingQueryBuilder();
      repo.createQueryBuilder.mockReturnValue(qb as never);
      const payload = "x' THEN 0 END; DROP TABLE users; --";

      await service.search({ q: payload, limit: 10 });

      for (const fragment of sql) {
        expect(fragment).not.toContain('DROP TABLE');
        expect(fragment).not.toContain("x'");
      }
      expect(Object.values(params)).toEqual(
        expect.arrayContaining([expect.stringContaining('drop table users')]),
      );
    });

    it('escapes LIKE wildcards in the search text', async () => {
      const { qb, params } = recordingQueryBuilder();
      repo.createQueryBuilder.mockReturnValue(qb as never);

      await service.search({ q: 'a%_b', limit: 10 });

      expect(params.search).toBe('%a\\%\\_b%');
      expect(params.prefix).toBe('a\\%\\_b%');
      expect(params.exact).toBe('a%_b');
    });

    it('returns nothing for queries shorter than 2 characters', async () => {
      expect(await service.search({ q: 'a', limit: 10 })).toEqual([]);
      expect(repo.createQueryBuilder).not.toHaveBeenCalled();
    });
  });

  describe('findNearby', () => {
    it('reads coordinates from entities and filters by distance (regression: always empty)', async () => {
      const delhi = {
        id: '1',
        code: 'DEL',
        name: 'Indira Gandhi International Airport',
        city: 'New Delhi',
        country: 'India',
        latitude: '28.5562000' as unknown as number, // decimals arrive as strings
        longitude: '77.1000000' as unknown as number,
        isActive: true,
      };
      const sydney = {
        ...delhi,
        id: '2',
        code: 'SYD',
        city: 'Sydney',
        latitude: -33.9399,
        longitude: 151.1753,
      };
      const { qb } = recordingQueryBuilder([delhi, sydney]);
      repo.createQueryBuilder.mockReturnValue(qb as never);

      const result = await service.findNearby(28.6, 77.2, 50);

      expect(result.map((a) => a.code)).toEqual(['DEL']);
    });
  });
});
