import recosEnterale from '../assets/recos-enterale.json';
import recosParenterale from '../assets/recos-parenterale.json';
import recosExclusions from '../assets/recos-exclusions.json';

const ALLOWED_KEYS = ['micronutriment', 'administrationTerms', 'clauses', 'excludedClauses', 'sources', 'replacesShared'];

interface Reco {
  [key: string]: unknown;
  micronutriment: string;
  clauses?: string[];
  excludedClauses?: string[];
  replacesShared?: boolean;
}

interface RecosFile {
  sharedRecommendations: Reco[];
  pathologiesRecommendations: {pathology: string, recommendations: Reco[]}[];
}

const recosFiles: Record<string, RecosFile> = {
  'recos-enterale': recosEnterale,
  'recos-parenterale': recosParenterale
};

const hasEdgeSpaces = (name: string) => name !== name.trim();

describe('recos data', () => {
  Object.entries(recosFiles).forEach(([name, file]) => {
    describe(name, () => {
      const pathologiesRecos = file.pathologiesRecommendations.flatMap(p => p.recommendations);
      const allRecos: Reco[] = [
        ...file.sharedRecommendations,
        ...pathologiesRecos
      ];

      it('should only use known recommendation keys', () => {
        const unknownKeys = allRecos.flatMap(reco => Object.keys(reco).filter(key => !ALLOWED_KEYS.includes(key)));
        expect(unknownKeys).toEqual([]);
      });

      it('should only exclude clauses that exist in the same file', () => {
        const knownClauses = new Set(allRecos.flatMap(reco => reco.clauses ?? []));
        const unknownExclusions = allRecos
          .flatMap(reco => reco.excludedClauses ?? [])
          .filter(clause => !knownClauses.has(clause));
        expect(unknownExclusions).toEqual([]);
      });

      it('should name micronutriments without leading or trailing space (D-2)', () => {
        expect(allRecos.map(reco => reco.micronutriment).filter(hasEdgeSpaces)).toEqual([]);
      });

      it('should only mark as replacing the shared recommendation a pathology one whose micronutriment has a shared recommendation (MN-5)', () => {
        const sharedMicronutriments = file.sharedRecommendations.map(reco => reco.micronutriment);
        expect(file.sharedRecommendations.filter(reco => reco.replacesShared !== undefined)).toEqual([]);
        expect(pathologiesRecos
          .filter(reco => reco.replacesShared)
          .filter(reco => !sharedMicronutriments.includes(reco.micronutriment))).toEqual([]);
      });
    });
  });

  it('should name excluded micronutriments without leading or trailing space (D-2)', () => {
    expect(recosExclusions.flatMap(exclusions => exclusions.excludedNutriments).filter(hasEdgeSpaces)).toEqual([]);
  });
});
