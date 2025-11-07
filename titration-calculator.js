/**
 * 高精度酸碱滴定计算引擎
 * 使用数值方法求解化学平衡方程
 */

// 酸的属性数据库
const ACID_DATABASE = {
    'HCl': {
        name: '盐酸',
        formula: 'HCl',
        type: 'strong',
        pKa: [],
        description: '强酸，完全电离，滴定曲线在等当点处有明显的突跃'
    },
    'HNO3': {
        name: '硝酸',
        formula: 'HNO₃',
        type: 'strong',
        pKa: [],
        description: '强酸，完全电离，常用于分析化学中'
    },
    'H2SO4': {
        name: '硫酸',
        formula: 'H₂SO₄',
        type: 'strong',
        pKa: [],
        description: '强二元酸，第一步完全电离，第二步部分电离'
    },
    'CH3COOH': {
        name: '乙酸',
        formula: 'CH₃COOH',
        type: 'weak',
        pKa: [4.76],
        description: '一元弱酸，pKa = 4.76，在半等当点处pH = pKa'
    },
    'HCOOH': {
        name: '甲酸',
        formula: 'HCOOH',
        type: 'weak',
        pKa: [3.75],
        description: '一元弱酸，pKa = 3.75，比乙酸稍强'
    },
    'C6H5COOH': {
        name: '苯甲酸',
        formula: 'C₆H₅COOH',
        type: 'weak',
        pKa: [4.20],
        description: '一元弱酸，pKa = 4.20，芳香族羧酸'
    },
    'H2CO3': {
        name: '碳酸',
        formula: 'H₂CO₃',
        type: 'polyprotic',
        pKa: [6.35, 10.33],
        description: '二元弱酸，pKa1 = 6.35，pKa2 = 10.33，有两个等当点'
    },
    'H3PO4': {
        name: '磷酸',
        formula: 'H₃PO₄',
        type: 'polyprotic',
        pKa: [2.15, 7.20, 12.35],
        description: '三元弱酸，有三个电离常数，可观察到三个等当点'
    }
};

class TitrationCalculator {
    constructor() {
        this.Kw = 1e-14; // 水的离子积
        this.tolerance = 1e-10; // 数值计算精度
        this.maxIterations = 100; // 最大迭代次数
    }

    /**
     * 使用牛顿迭代法求解pH
     * @param {Function} chargeBalance - 电荷平衡方程
     * @param {Function} derivative - 电荷平衡方程的导数
     * @param {number} initialGuess - 初始猜测的H+浓度
     * @returns {number} H+浓度
     */
    newtonRaphson(chargeBalance, derivative, initialGuess) {
        let h = initialGuess;

        for (let i = 0; i < this.maxIterations; i++) {
            const f = chargeBalance(h);
            const df = derivative(h);

            if (Math.abs(f) < this.tolerance) {
                return h;
            }

            const h_new = h - f / df;

            // 确保H+浓度为正
            if (h_new <= 0) {
                h = h / 2;
            } else {
                h = h_new;
            }

            if (Math.abs(h - h_new) < this.tolerance * h) {
                return h;
            }
        }

        return h;
    }

    /**
     * 计算强酸滴定的pH
     */
    calculateStrongAcidPH(Ca, Va, Cb, Vb) {
        const totalVolume = Va + Vb;

        if (totalVolume === 0) {
            return 7;
        }

        // 计算H+和OH-的浓度
        const nH = Ca * Va; // 酸的物质的量
        const nOH = Cb * Vb; // 碱的物质的量

        const excessH = nH - nOH;

        if (Math.abs(excessH) < 1e-12) {
            // 等当点
            return 7.0;
        } else if (excessH > 0) {
            // 过量酸
            const h = excessH / totalVolume;
            return -Math.log10(h);
        } else {
            // 过量碱
            const oh = -excessH / totalVolume;
            const h = this.Kw / oh;
            return -Math.log10(h);
        }
    }

    /**
     * 计算弱酸滴定的pH
     */
    calculateWeakAcidPH(Ca, Va, Cb, Vb, pKa) {
        const Ka = Math.pow(10, -pKa);
        const totalVolume = Va + Vb;

        if (totalVolume === 0) {
            return 7;
        }

        const nAcid = Ca * Va; // 酸的总物质的量
        const nBase = Cb * Vb; // 碱的物质的量

        // 电荷平衡方程: [H+] + [Na+] = [A-] + [OH-]
        // [Na+] = nBase / V
        // [A-] = Ka * Ctotal / ([H+] + Ka)
        // [OH-] = Kw / [H+]
        // Ctotal = nAcid / V

        const chargeBalance = (h) => {
            const Ctotal = nAcid / totalVolume;
            const sodium = nBase / totalVolume;
            const acetate = Ka * Ctotal / (h + Ka);
            const oh = this.Kw / h;
            return h + sodium - acetate - oh;
        };

        const derivative = (h) => {
            const Ctotal = nAcid / totalVolume;
            const d_acetate = -Ka * Ctotal / Math.pow(h + Ka, 2);
            const d_oh = -this.Kw / (h * h);
            return 1 - d_acetate - d_oh;
        };

        // 估计初始H+浓度
        let initialGuess;
        const f = nBase / nAcid;

        if (f < 0.01) {
            // 接近纯酸
            initialGuess = Math.sqrt(Ka * Ca);
        } else if (f > 0.99 && f < 1.01) {
            // 接近等当点
            initialGuess = Math.sqrt(this.Kw * Ka / (Ka + Cb * Vb / totalVolume));
        } else if (f > 0.4 && f < 0.6) {
            // 缓冲区域
            initialGuess = Ka;
        } else if (f > 1.5) {
            // 过量碱
            initialGuess = this.Kw / (Cb * (Vb - Va * Ca / Cb) / totalVolume);
        } else {
            initialGuess = 1e-7;
        }

        const h = this.newtonRaphson(chargeBalance, derivative, initialGuess);
        const pH = -Math.log10(h);

        // 确保pH在合理范围内
        return Math.max(0, Math.min(14, pH));
    }

    /**
     * 计算多元酸滴定的pH
     */
    calculatePolyproticAcidPH(Ca, Va, Cb, Vb, pKaArray) {
        const totalVolume = Va + Vb;

        if (totalVolume === 0) {
            return 7;
        }

        const Ka = pKaArray.map(pKa => Math.pow(10, -pKa));
        const nAcid = Ca * Va;
        const nBase = Cb * Vb;

        // 对于多元酸，使用分步处理的简化方法
        // 这种方法在大多数情况下给出足够准确的结果

        const chargeBalance = (h) => {
            const Ctotal = nAcid / totalVolume;
            const sodium = nBase / totalVolume;

            let anionConc = 0;
            let denominator = h;

            // 计算分母（alpha0的倒数）
            for (let i = 0; i < Ka.length; i++) {
                let term = 1;
                for (let j = 0; j <= i; j++) {
                    term *= Ka[j];
                }
                for (let j = 0; j < i + 1; j++) {
                    term /= h;
                }
                denominator += term;
            }

            // 计算各级阴离子浓度
            for (let i = 0; i < Ka.length; i++) {
                let numerator = 1;
                for (let j = 0; j <= i; j++) {
                    numerator *= Ka[j];
                }
                for (let j = 0; j < i + 1; j++) {
                    numerator /= h;
                }
                anionConc += (i + 1) * Ctotal * numerator / denominator;
            }

            const oh = this.Kw / h;
            return h + sodium - anionConc - oh;
        };

        const derivative = (h) => {
            const delta = h * 1e-8;
            return (chargeBalance(h + delta) - chargeBalance(h - delta)) / (2 * delta);
        };

        // 初始猜测
        let initialGuess = 1e-7;
        const f = nBase / nAcid;

        if (f < 0.1) {
            initialGuess = Math.sqrt(Ka[0] * Ca);
        } else if (Math.abs(f - 1) < 0.1) {
            initialGuess = Math.sqrt(Ka[0] * Ka[1]);
        } else if (pKaArray.length >= 2 && Math.abs(f - 2) < 0.1) {
            initialGuess = Math.sqrt(Ka[1] * this.Kw);
        } else {
            initialGuess = 1e-7;
        }

        const h = this.newtonRaphson(chargeBalance, derivative, initialGuess);
        const pH = -Math.log10(h);

        return Math.max(0, Math.min(14, pH));
    }

    /**
     * 计算滴定曲线
     */
    calculateTitrationCurve(acidType, acidConc, acidVol, baseConc, maxVolume, numPoints = 500) {
        const acid = ACID_DATABASE[acidType];
        const data = [];

        // 生成滴定点（在等当点附近增加采样密度）
        const volumes = this.generateVolumePoints(acidConc, acidVol, baseConc, maxVolume, numPoints);

        for (let Vb of volumes) {
            let pH;

            if (acid.type === 'strong') {
                pH = this.calculateStrongAcidPH(acidConc, acidVol, baseConc, Vb);
            } else if (acid.type === 'weak') {
                pH = this.calculateWeakAcidPH(acidConc, acidVol, baseConc, Vb, acid.pKa[0]);
            } else if (acid.type === 'polyprotic') {
                pH = this.calculatePolyproticAcidPH(acidConc, acidVol, baseConc, Vb, acid.pKa);
            }

            data.push({ volume: Vb, pH: pH });
        }

        return data;
    }

    /**
     * 生成滴定体积点（在等当点附近加密）
     */
    generateVolumePoints(Ca, Va, Cb, maxVolume, numPoints) {
        const volumes = [];

        // 计算理论等当点体积
        const equivalenceVolume = Ca * Va / Cb;

        // 分段生成点
        const sections = [
            { start: 0, end: Math.max(0, equivalenceVolume - 5), points: Math.floor(numPoints * 0.3) },
            { start: Math.max(0, equivalenceVolume - 5), end: equivalenceVolume + 5, points: Math.floor(numPoints * 0.4) },
            { start: equivalenceVolume + 5, end: maxVolume, points: Math.floor(numPoints * 0.3) }
        ];

        for (let section of sections) {
            if (section.start >= section.end) continue;

            for (let i = 0; i <= section.points; i++) {
                const v = section.start + (section.end - section.start) * i / section.points;
                if (v >= 0 && v <= maxVolume) {
                    volumes.push(v);
                }
            }
        }

        // 去重并排序
        return [...new Set(volumes)].sort((a, b) => a - b);
    }

    /**
     * 计算等当点信息
     */
    calculateEquivalencePoint(acidType, acidConc, acidVol, baseConc) {
        const acid = ACID_DATABASE[acidType];
        const equivalenceVolume = acidConc * acidVol / baseConc;

        let pH;

        if (acid.type === 'strong') {
            pH = this.calculateStrongAcidPH(acidConc, acidVol, baseConc, equivalenceVolume);
        } else if (acid.type === 'weak') {
            pH = this.calculateWeakAcidPH(acidConc, acidVol, baseConc, equivalenceVolume, acid.pKa[0]);
        } else if (acid.type === 'polyprotic') {
            pH = this.calculatePolyproticAcidPH(acidConc, acidVol, baseConc, equivalenceVolume, acid.pKa);
        }

        return { volume: equivalenceVolume, pH: pH };
    }

    /**
     * 计算初始pH
     */
    calculateInitialPH(acidType, acidConc) {
        const acid = ACID_DATABASE[acidType];

        if (acid.type === 'strong') {
            return -Math.log10(acidConc);
        } else if (acid.type === 'weak') {
            const Ka = Math.pow(10, -acid.pKa[0]);
            const h = Math.sqrt(Ka * acidConc);
            return -Math.log10(h);
        } else if (acid.type === 'polyprotic') {
            const Ka1 = Math.pow(10, -acid.pKa[0]);
            const h = Math.sqrt(Ka1 * acidConc);
            return -Math.log10(h);
        }

        return 7;
    }

    /**
     * 获取酸的信息
     */
    getAcidInfo(acidType) {
        return ACID_DATABASE[acidType];
    }
}
