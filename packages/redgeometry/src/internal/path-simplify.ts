import { COS_ACUTE } from "../core/consts.ts";
import {
    Bezier2Curve2,
    type ReadonlyBezier2Curve2,
    type ReadonlyBezier3Curve2,
    type ReadonlyBezierRCurve2,
} from "../primitives/bezier.ts";

/**
 * Returns `true` if the conic satisfies `cosTolerance`.
 */
export function isSimpleQuad(c: ReadonlyBezier2Curve2, cosTolerance: number): boolean {
    const v1 = c.p1.sub(c.p0);
    const v2 = c.p2.sub(c.p1);

    return v1.dot(v2) >= cosTolerance * Math.sqrt(v1.lengthSq() * v2.lengthSq());
}

export function simplifyParameterStepQuad(c: ReadonlyBezier2Curve2, m: number): number {
    const [qqa, qqb] = c.derivativeCoefficients();

    // m * (bx * bx + by * by) / (|ax * by - ay * bx| - m * (ax * bx + ay * by));
    return (m * qqb.lengthSq()) / (Math.abs(qqa.cross(qqb)) - m * qqa.dot(qqb));
}

export function simplifyDistanceCubic(c: ReadonlyBezier3Curve2): number {
    const v1 = c.p1.sub(c.p0);
    const v2 = c.p2.sub(c.p1);
    const v3 = c.p3.sub(c.p2);

    const v = v3.sub(v2).sub(v2).add(v1);

    return v.length();
}

export function simplifyParameterStepCubic(c: ReadonlyBezier3Curve2, k: number, tolerance: number): number {
    const v1 = c.p1.sub(c.p0);
    const v2 = c.p2.sub(c.p1);
    const v3 = c.p3.sub(c.p2);

    const v = v3.sub(v2).sub(v2).add(v1);
    const tol = k * tolerance;

    // Smallest parameter step to satisfy tolerance condition
    return Math.pow((tol * tol) / v.lengthSq(), 1 / 6);
}

/**
 * Returns `true` if the conic satisfies `simplifyTolerance`.
 *
 * Note: `simplifyTolerance` is expected to be premultiplied by `4`.
 */
export function isSimpleConic(c: ReadonlyBezierRCurve2, simplifyTolerance: number): boolean {
    const v1 = c.p1.sub(c.p0);
    const v2 = c.p2.sub(c.p1);

    return Math.abs(c.w - 1) * v2.sub(v1).length() < simplifyTolerance * (c.w + 1);
}

/**
 * Returns the factor for `simplifyEqualWeightStepConic` that satisfies `tolerance`.
 */
export function simplifyEqualWeightFactorConic(c: ReadonlyBezierRCurve2, tolerance: number): number {
    const v1 = c.p1.sub(c.p0);
    const v2 = c.p2.sub(c.p1);
    const v = v2.sub(v1);

    // `d / |2 * k|` is the distance from the center of the conic to its middle or to `p1`, whichever is larger
    const k = c.w * c.w - 1;
    const d = Math.max(1, c.w) * v.length();

    // All segments except the last have the same weight `w`. Replacing them by quadratic curves with the same control
    // points has an error of at most `e * d / |2 * k|` with `e = (w - 1)^2 / (2 * w)`. This is equal to `tolerance`.
    const e = tolerance * (Math.abs(2 * k) / d);

    // Solve for `w`, which is on the same side of `1` as `c.w`
    const r = Math.sqrt(e * (e + 2));
    const w = c.w > 1 ? 1 + e + r : 1 + e - r;

    // `simplifyEqualWeightStepConic` yields segments of weight `w` for this factor
    return w * Math.sqrt(k / (w * w - 1));
}

/**
 * Returns the parameter at which the segment that starts at `t` has to end.
 *
 * It is the last segment unless the result is between `0` and `1`. The result is negative if the step wraps around the
 * ellipse, which is only possible for `c.w < 1`.
 */
export function simplifyEqualWeightStepConic(c: ReadonlyBezierRCurve2, factor: number, t: number): number {
    // Denominator of the conic and its derivative
    const k = 2 * (c.w - 1);
    const n = 1 + k * t * (1 - t);
    const dn = k * (1 - 2 * t);

    // The weight `w` of the segment from `t` to `t + s` satisfies
    // `w * sqrt((c.w^2 - 1) / (w^2 - 1)) = n / s + dn / 2`. The left side is equal to `factor`.
    const s = n / (factor - 0.5 * dn);

    return t + s;
}

export function simplifyCubicMidpoint(c: ReadonlyBezier3Curve2): ReadonlyBezier2Curve2 {
    // Not continuous at endpoints (midpoint interpolation)
    const pc1 = c.p0.lerp(c.p1, 1.5);
    const pc2 = c.p3.lerp(c.p2, 1.5);
    const pc = pc1.lerp(pc2, 0.5);

    return new Bezier2Curve2(c.p0, pc, c.p3);
}

export function simplifyCubicContinious(c: ReadonlyBezier3Curve2): [ReadonlyBezier2Curve2, ReadonlyBezier2Curve2] {
    // Continuous at endpoints
    const pc1 = c.p0.lerp(c.p1, 0.75);
    const pc2 = c.p3.lerp(c.p2, 0.75);
    const pm = pc1.lerp(pc2, 0.5);

    const c1 = new Bezier2Curve2(c.p0, pc1, pm);
    const c2 = new Bezier2Curve2(pm, pc2, c.p3);

    return [c1, c2];
}

export function simplifyConic(c: ReadonlyBezierRCurve2): ReadonlyBezier2Curve2 {
    return new Bezier2Curve2(c.p0, c.p1, c.p2);
}

export function isDegenerateQuad(c0: ReadonlyBezier2Curve2): boolean {
    const v1 = c0.p1.sub(c0.p0);
    const v2 = c0.p2.sub(c0.p1);

    // Check if angle is too sharp
    return v1.dot(v2) < COS_ACUTE * Math.sqrt(v1.lengthSq() * v2.lengthSq());
}
