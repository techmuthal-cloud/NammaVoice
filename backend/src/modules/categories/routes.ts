import type { FastifyInstance } from 'fastify'
import type { Database } from '../../database/client.js'

interface CategoryRow {
  id: string
  label_en: string
  label_kn: string
  label_hi: string
  default_authority_type: string
}

export function registerCategoryRoutes(app: FastifyInstance, db: Database) {
  app.get('/api/v1/categories', async () => {
    const result = await db.query<CategoryRow>(
      `SELECT id, label_en, label_kn, label_hi, default_authority_type
       FROM complaint_categories
       ORDER BY id ASC`,
    )
    return {
      categories: result.rows.map((r) => ({
        id: r.id,
        labelEn: r.label_en,
        labelKn: r.label_kn,
        labelHi: r.label_hi,
        defaultAuthorityType: r.default_authority_type,
      })),
    }
  })
}
