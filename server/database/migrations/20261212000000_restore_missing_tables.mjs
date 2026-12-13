/**
 * Восстанавливает таблицы, которые не создались после импорта объединённой
 * истории миграций: на существующей базе записи о миграциях были отмечены
 * выполненными без фактического применения.
 *
 * @param {import('knex').Knex} db
 */
export async function up(db) {
  const sqlite = db.client.config.client === 'better-sqlite3'
  /** @param {import('knex').Knex.CreateTableBuilder} table */
  const id = (table) => table.text('id').primary().notNullable()
  /** @param {import('knex').Knex.CreateTableBuilder} table
   * @param {boolean} [updated] */
  const dates = (table, updated = false) => {
    for (const field of updated ? ['createdAt', 'updatedAt'] : ['createdAt']) {
      if (sqlite)
        table
          .bigInteger(field)
          .notNullable()
          .defaultTo(db.raw('(unixepoch() * 1000)'))
      else
        table
          .timestamp(field, { useTz: true })
          .notNullable()
          .defaultTo(db.fn.now())
    }
  }
  /** @param {import('knex').Knex.CreateTableBuilder} table
   * @param {string} field
   * @param {string} target */
  const ref = (table, field, target) =>
    table.text(field).references('id').inTable(target)
  const hasColumn = async (table, column) =>
    (await db.schema.hasTable(table)) &&
    (await db.schema.hasColumn(table, column))

  if (!(await db.schema.hasTable('ChatDialogue'))) {
    await db.schema.createTable('ChatDialogue', (t) => {
      id(t)
      dates(t)
      t.text('channel')
        .notNullable()
        .defaultTo('chat')
        .checkIn(['chat', 'feedback'])
      t.text('tokenId').references('id').inTable('Token').onDelete('SET NULL')
      t.text('requestId').notNullable().defaultTo('')
      ref(t, 'userId', 'User')
      t.index(['createdAt', 'id'])
      t.index('userId')
      t.unique(['tokenId', 'channel', 'requestId'])
    })
  } else {
    if (
      (await hasColumn('ChatDialogue', 'chatId')) &&
      !(await hasColumn('ChatDialogue', 'id'))
    ) {
      await db.raw('ALTER TABLE "ChatDialogue" RENAME COLUMN "chatId" TO "id"')
    }
    if (!(await hasColumn('ChatDialogue', 'channel'))) {
      await db.schema.alterTable('ChatDialogue', (t) => {
        t.text('channel').notNullable().defaultTo('chat')
      })
    }
    if (!(await hasColumn('ChatDialogue', 'tokenId'))) {
      await db.schema.alterTable('ChatDialogue', (t) => {
        t.text('tokenId').references('id').inTable('Token').onDelete('SET NULL')
      })
    }
    if (!(await hasColumn('ChatDialogue', 'requestId'))) {
      await db.schema.alterTable('ChatDialogue', (t) => {
        t.text('requestId').notNullable().defaultTo('')
      })
    }
    if (!(await hasColumn('ChatDialogue', 'userId'))) {
      await db.schema.alterTable('ChatDialogue', (t) => {
        ref(t, 'userId', 'User')
      })
    }
  }

  if (!(await db.schema.hasTable('ChatMessage'))) {
    await db.schema.createTable('ChatMessage', (t) => {
      t.increments('sequence')
      t.text('chatDialogueId')
        .notNullable()
        .references('id')
        .inTable('ChatDialogue')
        .onDelete('CASCADE')
      ref(t, 'userId', 'User')
      t.text('id')
      t.text('role')
        .notNullable()
        .checkIn(['user', 'assistant', 'tool_call', 'tool'])
      t.integer('indexed').notNullable().checkIn([0, 1])
      t.text('payload').notNullable()
      t.check(sqlite ? 'json_valid(??)' : 'CAST(?? AS jsonb) IS NOT NULL', [
        'payload',
      ])
      t.index(['chatDialogueId', 'sequence'])
      t.index(['chatDialogueId', 'id'])
      t.index(['indexed', 'sequence'])
      t.index('userId')
    })
  } else {
    if (
      (await hasColumn('ChatMessage', 'chatId')) &&
      !(await hasColumn('ChatMessage', 'chatDialogueId'))
    ) {
      await db.raw(
        'ALTER TABLE "ChatMessage" RENAME COLUMN "chatId" TO "chatDialogueId"',
      )
    }
    if (!(await hasColumn('ChatMessage', 'userId'))) {
      await db.schema.alterTable('ChatMessage', (t) => {
        ref(t, 'userId', 'User')
      })
    }
  }

  if (!(await db.schema.hasTable('CodexDialog'))) {
    await db.schema.createTable('CodexDialog', (t) => {
      t.text('id').primary().notNullable()
      t.text('chatDialogueId')
        .notNullable()
        .unique()
        .references('id')
        .inTable('ChatDialogue')
        .onDelete('CASCADE')
      t.text('threadId').notNullable().unique()
      dates(t)
    })
  }

  if (!(await db.schema.hasTable('CallRoom'))) {
    await db.schema.createTable('CallRoom', (t) => {
      t.text('id').primary().notNullable()
      t.text('title').notNullable()
      ref(t, 'createdById', 'User').notNullable()
      t.boolean('authenticatedOnly').notNullable().defaultTo(false)
      t.text('accessCodeHash')
      t.boolean('closed').notNullable().defaultTo(false)
      t.integer('version').notNullable().defaultTo(1)
    })
  }

  if (!(await db.schema.hasTable('ClientCertificateAccount'))) {
    await db.schema.createTable('ClientCertificateAccount', (t) => {
      t.text('fingerprint').primary().notNullable()
      ref(t, 'userId', 'User').notNullable()
    })
  }

  if (!(await db.schema.hasTable('PageError'))) {
    await db.schema.createTable('PageError', (t) => {
      t.text('url').primary().notNullable()
      t.bigInteger('lastOccurredAt').notNullable()
      t.integer('count').notNullable().defaultTo(1)
      t.text('status').checkIn(['Review', 'Resolved'])
      t.integer('statusCode').checkBetween([400, 599])
      t.index('lastOccurredAt')
    })
  }

  if (!(await db.schema.hasTable('PageErrorEvent'))) {
    await db.schema.createTable('PageErrorEvent', (t) => {
      t.text('eventKey').primary().notNullable()
      t.text('url')
        .notNullable()
        .references('url')
        .inTable('PageError')
        .onDelete('CASCADE')
      t.index('url')
    })
  }
}

/** @param {import('knex').Knex} db */
export async function down() {
  throw new Error(
    'Восстановите резервную копию для отката восстановления таблиц',
  )
}
