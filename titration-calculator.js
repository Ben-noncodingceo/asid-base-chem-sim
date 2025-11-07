/**
 * 高精度酸碱滴定计算引擎
 * 基于精确的电荷守恒方程和α-分数法
 * 参考：多元酸被强碱滴定的"最为精确"计算公式（含水自解离）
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
        this.Kw = 1e-14; // 水的离子积常数
        this.tolerance = 1e-12; // 数值计算精度
        this.maxIterations = 200; // 最大迭代次数
    }

    /**
     * 计算α-分数（多元酸的分布函数）
     * @param {number} H - H+浓度
     * @param {Array} Ka - 逐步电离常数数组
     * @returns {Array} α分数数组 [α0, α1, ..., αn]
     */
    calculateAlphaFractions(H, Ka) {
        const n = Ka.length;

        // 计算 P_j = ∏(i=1 to j) K_ai
        const P = [1]; // P_0 = 1
        for (let j = 1; j <= n; j++) {
            let prod = 1;
            for (let i = 0; i < j; i++) {
                prod *= Ka[i];
            }
            P.push(prod);
        }

        // 计算 D(H) = Σ(j=0 to n) P_j / H^j
        let D = 0;
        for (let j = 0; j <= n; j++) {
            D += P[j] / Math.pow(H, j);
        }

        // 计算 α_j(H) = (P_j / H^j) / D(H)
        const alpha = [];
        for (let j = 0; j <= n; j++) {
            alpha.push((P[j] / Math.pow(H, j)) / D);
        }

        return alpha;
    }

    /**
     * 精确电荷守恒方程
     * H + C_b' = K_w/H + Σ(j=0 to n) j * C_T * α_j(H)
     * @param {number} H - H+浓度
     * @param {number} CT - 酸的总浓度
     * @param {number} Cb_prime - 碱的等效浓度
     * @param {Array} Ka - 逐步电离常数数组
     * @returns {number} 电荷平衡函数值
     */
    chargeBalanceEquation(H, CT, Cb_prime, Ka) {
        const n = Ka.length;

        // 计算OH-浓度
        const OH = this.Kw / H;

        // 计算α-分数
        const alpha = this.calculateAlphaFractions(H, Ka);

        // 计算阴离子浓度的加权和: Σ(j * C_T * α_j)
        let anionSum = 0;
        for (let j = 0; j <= n; j++) {
            anionSum += j * CT * alpha[j];
        }

        // 电荷守恒: [H+] + [Na+] = [OH-] + Σ(j * [A^j-])
        return H + Cb_prime - OH - anionSum;
    }

    /**
     * 电荷守恒方程的数值导数
     */
    chargeBalanceDerivative(H, CT, Cb_prime, Ka) {
        const delta = H * 1e-8;
        const f_plus = this.chargeBalanceEquation(H + delta, CT, Cb_prime, Ka);
        const f_minus = this.chargeBalanceEquation(H - delta, CT, Cb_prime, Ka);
        return (f_plus - f_minus) / (2 * delta);
    }

    /**
     * 使用牛顿-拉夫森法求解pH
     * @param {number} CT - 酸的总浓度
     * @param {number} Cb_prime - 碱的等效浓度
     * @param {Array} Ka - 逐步电离常数数组
     * @param {number} initialGuess - 初始猜测的H+浓度
     * @returns {number} H+浓度
     */
    solveForH(CT, Cb_prime, Ka, initialGuess) {
        let H = initialGuess;

        for (let iter = 0; iter < this.maxIterations; iter++) {
            const f = this.chargeBalanceEquation(H, CT, Cb_prime, Ka);

            // 检查是否收敛
            if (Math.abs(f) < this.tolerance) {
                return H;
            }

            const df = this.chargeBalanceDerivative(H, CT, Cb_prime, Ka);

            // 牛顿迭代
            const H_new = H - f / df;

            // 确保H+浓度为正且合理
            if (H_new <= 0 || H_new > 1 || isNaN(H_new)) {
                H = H / 2; // 回退策略
            } else {
                H = H_new;
            }

            // 检查相对变化
            if (Math.abs(f / df) < this.tolerance * H) {
                return H;
            }
        }

        // 如果未收敛，使用二分法作为备用
        return this.bisectionMethod(CT, Cb_prime, Ka);
    }

    /**
     * 二分法求解（备用方法）
     */
    bisectionMethod(CT, Cb_prime, Ka) {
        let H_low = 1e-15;
        let H_high = 1.0;

        for (let iter = 0; iter < this.maxIterations; iter++) {
            const H_mid = (H_low + H_high) / 2;
            const f_mid = this.chargeBalanceEquation(H_mid, CT, Cb_prime, Ka);

            if (Math.abs(f_mid) < this.tolerance) {
                return H_mid;
            }

            const f_low = this.chargeBalanceEquation(H_low, CT, Cb_prime, Ka);

            if (f_low * f_mid < 0) {
                H_high = H_mid;
            } else {
                H_low = H_mid;
            }

            if ((H_high - H_low) < this.tolerance * H_mid) {
                return H_mid;
            }
        }

        return (H_low + H_high) / 2;
    }

    /**
     * 估计初始H+浓度
     */
    estimateInitialH(CT, Cb_prime, Ka) {
        if (Ka.length === 0) {
            // 强酸的情况
            const excess = CT - Cb_prime;
            if (Math.abs(excess) < 1e-10) {
                return 1e-7; // 等当点附近
            } else if (excess > 0) {
                return excess; // 过量酸
            } else {
                return this.Kw / (-excess); // 过量碱
            }
        }

        const Ka1 = Ka[0];
        const f = Cb_prime / CT; // 滴定分数

        if (f < 0.1) {
            // 接近纯酸
            return Math.sqrt(Ka1 * CT);
        } else if (f > 0.4 && f < 0.6) {
            // 缓冲区域
            return Ka1;
        } else if (f > 0.9 && f < 1.1) {
            // 等当点附近
            if (Ka.length >= 2) {
                return Math.sqrt(Ka1 * Ka[1]);
            } else {
                return Math.sqrt(this.Kw * Ka1);
            }
        } else if (f > 1.5) {
            // 过量碱
            const excess_base = Cb_prime - CT;
            return this.Kw / excess_base;
        } else {
            return 1e-7;
        }
    }

    /**
     * 计算精确pH（统一方法，适用于所有类型的酸）
     * @param {number} Ca - 酸的初始浓度 (mol/L)
     * @param {number} Va - 酸的初始体积 (mL)
     * @param {number} Cb - 碱的浓度 (mol/L)
     * @param {number} Vb - 碱的滴定体积 (mL)
     * @param {Array} pKa - pKa值数组（强酸为空数组）
     * @returns {number} pH值
     */
    calculatePrecisePH(Ca, Va, Cb, Vb, pKa) {
        // 体积折算
        const V_tot = Va + Vb;

        if (V_tot === 0) {
            return 7.0;
        }

        // 计算总浓度和等效碱浓度
        const CT = (Ca * Va) / V_tot;
        const Cb_prime = (Cb * Vb) / V_tot;

        // 将pKa转换为Ka
        const Ka = pKa.map(pk => Math.pow(10, -pk));

        // 对于强酸，使用空数组（表示完全电离）
        if (Ka.length === 0) {
            // 强酸：直接计算H+浓度
            const excess_H = CT - Cb_prime;

            if (Math.abs(excess_H) < 1e-12) {
                // 等当点：纯水
                return 7.0;
            } else if (excess_H > 0) {
                // 过量酸
                const H = excess_H + Math.sqrt(excess_H * excess_H + 4 * this.Kw) / 2;
                // 更精确的公式考虑水的自解离
                const H_precise = (excess_H + Math.sqrt(excess_H * excess_H + 4 * this.Kw)) / 2;
                return -Math.log10(H_precise);
            } else {
                // 过量碱
                const excess_OH = -excess_H;
                const OH = (excess_OH + Math.sqrt(excess_OH * excess_OH + 4 * this.Kw)) / 2;
                const H = this.Kw / OH;
                return -Math.log10(H);
            }
        }

        // 估计初始H+浓度
        const initialH = this.estimateInitialH(CT, Cb_prime, Ka);

        // 求解电荷守恒方程
        const H = this.solveForH(CT, Cb_prime, Ka, initialH);

        // 计算pH
        const pH = -Math.log10(H);

        // 确保pH在合理范围内
        return Math.max(0, Math.min(14, pH));
    }

    /**
     * 计算滴定曲线（增加采样点以提高光滑度）
     */
    calculateTitrationCurve(acidType, acidConc, acidVol, baseConc, maxVolume, numPoints = 1000) {
        const acid = ACID_DATABASE[acidType];
        const data = [];

        // 生成滴定点（在等当点附近增加采样密度）
        const volumes = this.generateVolumePoints(acidConc, acidVol, baseConc, maxVolume, numPoints);

        for (let Vb of volumes) {
            const pH = this.calculatePrecisePH(acidConc, acidVol, baseConc, Vb, acid.pKa);
            data.push({ volume: Vb, pH: pH });
        }

        return data;
    }

    /**
     * 生成滴定体积点（智能加密采样）
     */
    generateVolumePoints(Ca, Va, Cb, maxVolume, numPoints) {
        const volumes = [];

        // 计算理论等当点体积
        const equivalenceVolume = Ca * Va / Cb;

        // 定义关键区域
        const regions = [
            { start: 0, end: Math.max(0.5, equivalenceVolume * 0.5), points: Math.floor(numPoints * 0.2), type: 'normal' },
            { start: Math.max(0.5, equivalenceVolume * 0.5), end: Math.max(1, equivalenceVolume - 2), points: Math.floor(numPoints * 0.15), type: 'normal' },
            { start: Math.max(1, equivalenceVolume - 2), end: equivalenceVolume + 2, points: Math.floor(numPoints * 0.4), type: 'dense' },
            { start: equivalenceVolume + 2, end: Math.min(maxVolume, equivalenceVolume * 1.5), points: Math.floor(numPoints * 0.15), type: 'normal' },
            { start: Math.min(maxVolume, equivalenceVolume * 1.5), end: maxVolume, points: Math.floor(numPoints * 0.1), type: 'sparse' }
        ];

        for (let region of regions) {
            if (region.start >= region.end || region.start > maxVolume) continue;

            const actualEnd = Math.min(region.end, maxVolume);

            for (let i = 0; i <= region.points; i++) {
                const v = region.start + (actualEnd - region.start) * i / region.points;
                if (v >= 0 && v <= maxVolume) {
                    volumes.push(v);
                }
            }
        }

        // 去重并排序
        const uniqueVolumes = [...new Set(volumes)].sort((a, b) => a - b);

        return uniqueVolumes;
    }

    /**
     * 计算等当点信息
     */
    calculateEquivalencePoint(acidType, acidConc, acidVol, baseConc) {
        const acid = ACID_DATABASE[acidType];
        const equivalenceVolume = acidConc * acidVol / baseConc;

        const pH = this.calculatePrecisePH(acidConc, acidVol, baseConc, equivalenceVolume, acid.pKa);

        return { volume: equivalenceVolume, pH: pH };
    }

    /**
     * 计算所有等当点（适用于多元酸）
     * @param {string} acidType - 酸类型
     * @param {number} acidConc - 酸浓度 (mol/L)
     * @param {number} acidVol - 酸体积 (mL)
     * @param {number} baseConc - 碱浓度 (mol/L)
     * @returns {Array} 等当点数组，每个等当点包含 volume, pH, order
     */
    calculateAllEquivalencePoints(acidType, acidConc, acidVol, baseConc) {
        const acid = ACID_DATABASE[acidType];
        const equivalencePoints = [];

        // 确定等当点数量（基于pKa的数量）
        const numEquivalencePoints = acid.pKa.length > 0 ? acid.pKa.length : 1;

        // 对于每个等当点
        for (let i = 1; i <= numEquivalencePoints; i++) {
            // 计算第i个等当点的体积
            // 对于一元酸：V_eq = Ca * Va / Cb
            // 对于二元酸：V_eq1 = Ca * Va / Cb, V_eq2 = 2 * Ca * Va / Cb
            // 对于三元酸：V_eq1 = Ca * Va / Cb, V_eq2 = 2 * Ca * Va / Cb, V_eq3 = 3 * Ca * Va / Cb
            const equivalenceVolume = i * acidConc * acidVol / baseConc;

            // 计算该等当点的pH
            const pH = this.calculatePrecisePH(acidConc, acidVol, baseConc, equivalenceVolume, acid.pKa);

            equivalencePoints.push({
                volume: equivalenceVolume,
                pH: pH,
                order: i  // 标记是第几个等当点
            });
        }

        return equivalencePoints;
    }

    /**
     * 计算初始pH
     */
    calculateInitialPH(acidType, acidConc) {
        const acid = ACID_DATABASE[acidType];

        // 使用精确方法计算初始pH（Vb = 0）
        const pH = this.calculatePrecisePH(acidConc, 1, acidConc, 0, acid.pKa);

        return pH;
    }

    /**
     * 获取酸的信息
     */
    getAcidInfo(acidType) {
        return ACID_DATABASE[acidType];
    }
}
