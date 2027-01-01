import { assertUnreachable } from "../internal/debug.ts";
import {
    isSimpleConic,
    simplifyConic,
    simplifyCubicContinious,
    simplifyDistanceCubic,
    simplifyEqualWeightFactorConic,
    simplifyEqualWeightStepConic,
    simplifyParameterStepCubic,
} from "../internal/path-simplify.ts";
import {
    Bezier2Curve2,
    Bezier3Curve2,
    BezierRCurve2,
    type ReadonlyBezier3Curve2,
    type ReadonlyBezierRCurve2,
} from "../primitives/bezier.ts";
import { Vector2 } from "../primitives/vector.ts";
import type { PathQualityOptions } from "./path-options.ts";
import { type Path2 } from "./path.ts";

export interface PathSimplify2 {
    process(input: Path2, output: Path2): void;
    setQualityOptions(options: PathQualityOptions): void;
}

/**
 * Incremental path simplifying.
 *
 * References:
 * - Fabian Yzerman.
 *   *Fast approaches to simplify and offset Bézier curves within specified error limits*.
 *   https://blend2d.com/
 */
export class PathSimplifyIncremental2 implements PathSimplify2 {
    public tolerance: number;

    public constructor(qualityOptions: PathQualityOptions) {
        this.tolerance = qualityOptions.simplifyTolerance;
    }

    public process(input: Path2, output: Path2): void {
        if (!input.isValid()) {
            return;
        }

        const commands = input.getCommands();
        const points = input.getPoints();

        let cIdx = 0;
        let pIdx = 0;

        let p0 = Vector2.ZERO;

        while (cIdx < commands.length) {
            const command = commands[cIdx++];
            switch (command.type) {
                case 0 /* MOVE */: {
                    p0 = points[pIdx++];
                    output.moveTo(p0);
                    break;
                }
                case 1 /* LINEAR */: {
                    const p1 = points[pIdx++];
                    output.lineTo(p1);
                    p0 = p1;
                    break;
                }
                case 2 /* QUADRATIC */: {
                    const c = new Bezier2Curve2(p0, points[pIdx++], points[pIdx++]);
                    output.quadTo(c.p1, c.p2);
                    p0 = c.p2;
                    break;
                }
                case 3 /* CUBIC */: {
                    const c = new Bezier3Curve2(p0, points[pIdx++], points[pIdx++], points[pIdx++]);
                    this.simplifyCubic(output, c);
                    p0 = c.p3;
                    break;
                }
                case 4 /* CONIC */: {
                    const c = new BezierRCurve2(p0, points[pIdx++], points[pIdx++], command.w);
                    this.simplifyConic(output, c);
                    p0 = c.p2;
                    break;
                }
                case 5 /* CLOSE */: {
                    output.close();
                    break;
                }
                default: {
                    assertUnreachable(command);
                }
            }
        }
    }

    public setQualityOptions(options: PathQualityOptions): void {
        this.tolerance = options.simplifyTolerance;
    }

    private simplifyConic(output: Path2, c: ReadonlyBezierRCurve2): void {
        const factor = simplifyEqualWeightFactorConic(c, this.tolerance);

        let t0 = 0;
        let t1 = simplifyEqualWeightStepConic(c, factor, t0);

        while (t1 > 0 && t1 < 1) {
            const p1 = c.blossomAt(t0, t1);
            const p2 = c.blossomAt(t1, t1);

            output.quadTo(p1, p2);

            t0 = t1;
            t1 = simplifyEqualWeightStepConic(c, factor, t0);
        }

        if (t0 > 0) {
            const p1 = c.blossomAt(t0, 1);

            output.quadTo(p1, c.p2);
        } else {
            // The blossom of the whole curve is not defined if the weight is zero or infinite
            output.quadTo(c.p1, c.p2);
        }
    }

    private simplifyCubic(output: Path2, c0: ReadonlyBezier3Curve2): void {
        let t = simplifyParameterStepCubic(c0, 54, this.tolerance);
        let c = c0;

        while (t < 1) {
            const [c1, c2] = c.splitAt(t);

            const [cc1, cc2] = simplifyCubicContinious(c1);
            output.quadTo(cc1.p1, cc1.p2);
            output.quadTo(cc2.p1, cc2.p2);

            t = t / (1 - t);
            c = c2;
        }

        const [cc1, cc2] = simplifyCubicContinious(c);
        output.quadTo(cc1.p1, cc1.p2);
        output.quadTo(cc2.p1, cc2.p2);
    }
}

/**
 * Recursive path simplifying.
 *
 * References:
 * - Fabian Yzerman.
 *   *Fast approaches to simplify and offset Bézier curves within specified error limits*.
 *   https://blend2d.com/
 */
export class PathSimplifyRecursive2 implements PathSimplify2 {
    public tolerance: number;

    public constructor(qualityOptions: PathQualityOptions) {
        this.tolerance = qualityOptions.simplifyTolerance;
    }

    public process(input: Path2, output: Path2): void {
        if (!input.isValid()) {
            return;
        }

        const commands = input.getCommands();
        const points = input.getPoints();

        let cIdx = 0;
        let pIdx = 0;

        let p0 = Vector2.ZERO;

        while (cIdx < commands.length) {
            const command = commands[cIdx++];
            switch (command.type) {
                case 0 /* MOVE */: {
                    p0 = points[pIdx++];
                    output.moveTo(p0);
                    break;
                }
                case 1 /* LINEAR */: {
                    const p1 = points[pIdx++];
                    output.lineTo(p1);
                    p0 = p1;
                    break;
                }
                case 2 /* QUADRATIC */: {
                    const c = new Bezier2Curve2(p0, points[pIdx++], points[pIdx++]);
                    output.quadTo(c.p1, c.p2);
                    p0 = c.p2;
                    break;
                }
                case 3 /* CUBIC */: {
                    const c = new Bezier3Curve2(p0, points[pIdx++], points[pIdx++], points[pIdx++]);
                    this.simplifyCubic(output, c);
                    p0 = c.p3;
                    break;
                }
                case 4 /* CONIC */: {
                    const c = new BezierRCurve2(p0, points[pIdx++], points[pIdx++], command.w);
                    this.simplifyConic(output, c);
                    p0 = c.p2;
                    break;
                }
                case 5 /* CLOSE */: {
                    output.close();
                    break;
                }
                default: {
                    assertUnreachable(command);
                }
            }
        }
    }

    public setQualityOptions(options: PathQualityOptions): void {
        this.tolerance = options.simplifyTolerance;
    }

    private simplifyConic(output: Path2, c0: ReadonlyBezierRCurve2): void {
        const tol = 4 * this.tolerance;

        const simplifyConicRecursive = (c: ReadonlyBezierRCurve2): void => {
            if (isSimpleConic(c, tol)) {
                const cc = simplifyConic(c);
                output.quadTo(cc.p1, cc.p2);
            } else {
                const [c1, c2] = c.splitAt(0.5);
                simplifyConicRecursive(c1);
                simplifyConicRecursive(c2);
            }
        };

        simplifyConicRecursive(c0);
    }

    private simplifyCubic(output: Path2, c0: ReadonlyBezier3Curve2): void {
        const tol = 54 * this.tolerance;
        const d = simplifyDistanceCubic(c0);

        const simplifyCubicRecursive = (c: ReadonlyBezier3Curve2, d: number): void => {
            if (tol > d) {
                const [cc1, cc2] = simplifyCubicContinious(c);
                output.quadTo(cc1.p1, cc1.p2);
                output.quadTo(cc2.p1, cc2.p2);
            } else {
                const [c1, c2] = c.splitAt(0.5);
                simplifyCubicRecursive(c1, 0.125 * d);
                simplifyCubicRecursive(c2, 0.125 * d);
            }
        };

        simplifyCubicRecursive(c0, d);
    }
}
