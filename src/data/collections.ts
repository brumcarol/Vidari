import type { Book, CalendarEvent, EntityLink, EventLog, Franchise, Genre, Goal, Habit, HabitLog, HouseRoom, HouseTask, Inspiration, MiniRoutine, MusicAlbum, MusicLink, MusicTrack, Place, PlaceItem, Project, RoutineBlock, RoutineLog, SpiritualConnection, SpiritualType, Task, TaskLog, Review, Saga, ShelfItem, Title, WishlistItem, Hobby, Draw, Preference, FinRecurrence, FinIncome, FinBill, FinExpense, FinInvestment, FinInvestmentMove, FinReserve, FinReserveMove, Poem, PoemVersion, PoemCollection, PoemFragment, TherapyJourney, TherapySession, TherapyEntry, BeautyArea, BeautyProduct, BeautyCare, BeautyCareLog, BeautyPack, BeautyUse, BeautyTask, VisualCategory, VisualRef, VisualPalette, VisualLook, VisualPanel, VisualPanelVersion, VisualAnswer, VisualTrait, VisualLibraryEntry, VisualSnapshot, WardrobeOption, WardrobeItem, WardrobeLook, WardrobePlan, WardrobeWear, HealthSpecialty, HealthPro, HealthItem, FitExercise, FitSession, FitLog, BodyCheckin, StudyGroup, StudyTopic, StudyNote, StudyMaterial, CheckRecord, ReadingEntry, HealthSituation, HealthEpisode, JournalDay, JournalPage } from '@/domain/entities'
import type { Palette } from '@/design-system/theme/types'
import type { AppearanceLayer, CustomOrnament } from '@/design-system/theme/types'
import type { SavedView } from '@/views/types'
import type { DashboardLayout } from '@/features/dashboard/types'

/**
 * Mapa de coleções → tipo do registro → tabela no Supabase.
 * Adicionar uma nova área = adicionar uma linha aqui + a migração SQL.
 */
export interface CollectionMap {
  tasks: Task
  events: CalendarEvent
  habits: Habit
  habit_logs: HabitLog
  routine_blocks: RoutineBlock
  goals: Goal
  projects: Project
  entity_links: EntityLink
  views: SavedView
  appearance_layers: AppearanceLayer
  dashboard_layouts: DashboardLayout
  routine_logs: RoutineLog
  spiritual_connections: SpiritualConnection
  spiritual_types: SpiritualType
  palettes: Palette
  task_logs: TaskLog
  event_logs: EventLog
  custom_ornaments: CustomOrnament
  mini_routines: MiniRoutine
  house_rooms: HouseRoom
  house_tasks: HouseTask
  wishlist_items: WishlistItem
  places: Place
  place_items: PlaceItem
  inspirations: Inspiration
  music_links: MusicLink
  music_albums: MusicAlbum
  music_tracks: MusicTrack
  genres: Genre
  franchises: Franchise
  titles: Title
  reviews: Review
  books: Book
  sagas: Saga
  shelf_items: ShelfItem
  hobbies: Hobby
  draws: Draw
  preferences: Preference
  fin_recurrences: FinRecurrence
  fin_incomes: FinIncome
  fin_bills: FinBill
  fin_expenses: FinExpense
  fin_investments: FinInvestment
  fin_investment_moves: FinInvestmentMove
  fin_reserves: FinReserve
  fin_reserve_moves: FinReserveMove
  poems: Poem
  poem_versions: PoemVersion
  poem_collections: PoemCollection
  poem_fragments: PoemFragment
  therapy_journeys: TherapyJourney
  therapy_sessions: TherapySession
  therapy_entries: TherapyEntry
  beauty_areas: BeautyArea
  beauty_products: BeautyProduct
  beauty_cares: BeautyCare
  beauty_care_logs: BeautyCareLog
  beauty_packs: BeautyPack
  beauty_uses: BeautyUse
  beauty_tasks: BeautyTask
  visual_categories: VisualCategory
  visual_refs: VisualRef
  visual_palettes: VisualPalette
  visual_looks: VisualLook
  visual_panels: VisualPanel
  visual_panel_versions: VisualPanelVersion
  visual_answers: VisualAnswer
  visual_traits: VisualTrait
  visual_library: VisualLibraryEntry
  visual_snapshots: VisualSnapshot
  wardrobe_options: WardrobeOption
  wardrobe_items: WardrobeItem
  wardrobe_looks: WardrobeLook
  wardrobe_plans: WardrobePlan
  wardrobe_wears: WardrobeWear
  health_specialties: HealthSpecialty
  health_pros: HealthPro
  health_items: HealthItem
  fit_exercises: FitExercise
  fit_sessions: FitSession
  fit_logs: FitLog
  body_checkins: BodyCheckin
  study_groups: StudyGroup
  study_topics: StudyTopic
  study_notes: StudyNote
  study_materials: StudyMaterial
  check_records: CheckRecord
  reading_entries: ReadingEntry
  health_situations: HealthSituation
  health_episodes: HealthEpisode
  journal_days: JournalDay
  journal_pages: JournalPage
}
export type CollectionName = keyof CollectionMap
export type RecordOf<C extends CollectionName> = CollectionMap[C]
export type NewRecord<C extends CollectionName> = Omit<RecordOf<C>, 'id' | 'createdAt' | 'updatedAt'> & {
  id?: string
}
export type Patch<C extends CollectionName> = Partial<Omit<RecordOf<C>, 'id' | 'createdAt'>>

export const COLLECTION_TABLES: Record<CollectionName, string> = {
  tasks: 'tasks',
  events: 'events',
  habits: 'habits',
  habit_logs: 'habit_logs',
  routine_blocks: 'routine_blocks',
  goals: 'goals',
  projects: 'projects',
  entity_links: 'entity_links',
  views: 'views',
  appearance_layers: 'appearance_layers',
  dashboard_layouts: 'dashboard_layouts',
  routine_logs: 'routine_logs',
  spiritual_connections: 'spiritual_connections',
  spiritual_types: 'spiritual_types',
  palettes: 'palettes',
  task_logs: 'task_logs',
  event_logs: 'event_logs',
  custom_ornaments: 'custom_ornaments',
  mini_routines: 'mini_routines',
  house_rooms: 'house_rooms',
  house_tasks: 'house_tasks',
  wishlist_items: 'wishlist_items',
  places: 'places',
  place_items: 'place_items',
  inspirations: 'inspirations',
  music_links: 'music_links',
  music_albums: 'music_albums',
  music_tracks: 'music_tracks',
  genres: 'genres',
  franchises: 'franchises',
  titles: 'titles',
  reviews: 'reviews',
  books: 'books',
  sagas: 'sagas',
  shelf_items: 'shelf_items',
  hobbies: 'hobbies',
  draws: 'draws',
  preferences: 'preferences',
  fin_recurrences: 'fin_recurrences',
  fin_incomes: 'fin_incomes',
  fin_bills: 'fin_bills',
  fin_expenses: 'fin_expenses',
  fin_investments: 'fin_investments',
  fin_investment_moves: 'fin_investment_moves',
  fin_reserves: 'fin_reserves',
  fin_reserve_moves: 'fin_reserve_moves',
  poems: 'poems',
  poem_versions: 'poem_versions',
  poem_collections: 'poem_collections',
  poem_fragments: 'poem_fragments',
  therapy_journeys: 'therapy_journeys',
  therapy_sessions: 'therapy_sessions',
  therapy_entries: 'therapy_entries',
  beauty_areas: 'beauty_areas',
  beauty_products: 'beauty_products',
  beauty_cares: 'beauty_cares',
  beauty_care_logs: 'beauty_care_logs',
  beauty_packs: 'beauty_packs',
  beauty_uses: 'beauty_uses',
  beauty_tasks: 'beauty_tasks',
  visual_categories: 'visual_categories',
  visual_refs: 'visual_refs',
  visual_palettes: 'visual_palettes',
  visual_looks: 'visual_looks',
  visual_panels: 'visual_panels',
  visual_panel_versions: 'visual_panel_versions',
  visual_answers: 'visual_answers',
  visual_traits: 'visual_traits',
  visual_library: 'visual_library',
  visual_snapshots: 'visual_snapshots',
  wardrobe_options: 'wardrobe_options',
  wardrobe_items: 'wardrobe_items',
  wardrobe_looks: 'wardrobe_looks',
  wardrobe_plans: 'wardrobe_plans',
  wardrobe_wears: 'wardrobe_wears',
  health_specialties: 'health_specialties',
  health_pros: 'health_pros',
  health_items: 'health_items',
  fit_exercises: 'fit_exercises',
  fit_sessions: 'fit_sessions',
  fit_logs: 'fit_logs',
  body_checkins: 'body_checkins',
  study_groups: 'study_groups',
  study_topics: 'study_topics',
  study_notes: 'study_notes',
  study_materials: 'study_materials',
  check_records: 'check_records',
  reading_entries: 'reading_entries',
  health_situations: 'health_situations',
  health_episodes: 'health_episodes',
  journal_days: 'journal_days',
  journal_pages: 'journal_pages',
}
