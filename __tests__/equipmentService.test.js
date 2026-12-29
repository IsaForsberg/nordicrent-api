// 1. Hämta det som ska testas
const EquipmentService = require('../src/services/equipmentService');

// 2. Exempeldata: en rad från databasen
const row = {
  equipment_id: 1,
  model_name: 'Touring Kayak',
  category_name: 'Water sports',
  depot_name_city: 'NordicRent Hamnen, Göteborg',
  current_daily_price: '349.00',
  status: 'available',
};

// 3. Förberedelse: körs före varje test
let repository;
let service;

beforeEach(() => {
  repository = {
    findById: jest.fn().mockResolvedValue(row),
    findCategoryIdByName: jest.fn().mockResolvedValue(2),
    findDepotIdByNameCity: jest.fn().mockResolvedValue(3),
    create: jest.fn().mockResolvedValue(1),
    update: jest.fn().mockResolvedValue(1),
  };
  service = new EquipmentService(repository);
});

// 4. Testerna
test('PATCH with only a new price keeps the other fields', async () => {
  await service.update(1, { dailyRate: 299 });

  expect(repository.update).toHaveBeenCalledWith(1, {
    name: 'Touring Kayak',
    categoryId: 2,
    depotId: 3,
    dailyRate: 299,
    status: 'available',
  });
});

test('rented equipment cannot be set to available', async () => {
  repository.findById.mockResolvedValue({ ...row, status: 'rented' });

  await expect(service.update(1, { status: 'available' }))
    .rejects.toMatchObject({ status: 409, code: 'EQUIPMENT_RENTED' });

  expect(repository.update).not.toHaveBeenCalled();
});

test('an unknown category is rejected and nothing is saved', async () => {
  repository.findCategoryIdByName.mockResolvedValue(null);

  const input = {
    name: 'Touring Kayak',
    category: 'Spaceships',
    depot: 'NordicRent Hamnen, Göteborg',
    dailyRate: 349,
    status: 'available',
  };

  await expect(service.create(input))
    .rejects.toMatchObject({ status: 400, code: 'INVALID_CATEGORY' });

  expect(repository.create).not.toHaveBeenCalled();
});