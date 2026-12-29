const ReportService = require('../src/services/reportService');

test('a report for equipment that does not exist is not saved', async () => {
  const reportRepository = { create: jest.fn() };                            // MongoDB
  const equipmentRepository = { findById: jest.fn().mockResolvedValue(null) }; // MySQL
  const service = new ReportService(reportRepository, equipmentRepository);

  await expect(service.create({ equipmentId: 999 }))
    .rejects.toMatchObject({ status: 404, code: 'EQUIPMENT_NOT_FOUND' });

  expect(reportRepository.create).not.toHaveBeenCalled();
});