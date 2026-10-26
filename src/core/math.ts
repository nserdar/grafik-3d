import { create, derivativeDependencies, parseDependencies } from 'mathjs';

/** Yalnızca ihtiyaç duyulan parçalarla kurulmuş math.js örneği (paket boyutu için). */
// Bağımlılık nesneleri tiplerde `| undefined` görünür ama her zaman tanımlıdır.
export const math = create({
  parseDependencies: parseDependencies!,
  derivativeDependencies: derivativeDependencies!,
});
