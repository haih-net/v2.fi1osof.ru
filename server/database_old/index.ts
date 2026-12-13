import '../env'
import knex, { type Knex } from 'knex'

export function createDatabase(): Knex {
  const connection = (): { connectionString: string; options: string } => {
    const value = process.env.DATABASE_URL
    if (!value) {
      throw new Error('Не задана переменная окружения DATABASE_URL')
    }
    return {
      connectionString: value,
      options: '-c default_transaction_read_only=on',
    }
  }

  return knex({
    client: 'pg',
    connection,
    pool: { min: 0, max: 10 },
    acquireConnectionTimeout: 10000,
  })
}

export const dbOld: Knex = createDatabase()
