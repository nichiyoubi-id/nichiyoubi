"""Bobot Real-ESRGAN general-x4v3 (.pth) -> ONNX tanpa torch. dni = campuran bobot tajam dan bobot peredam derau."""
import sys, pickle, zipfile, numpy as np, onnx
from onnx import helper as h, numpy_helper as nh, TensorProto as T
def muat(p):
    z = zipfile.ZipFile(p); akar = z.namelist()[0].split("/")[0]
    def tensor(st, off, size, stride, *_):
        n = int(np.prod(size)); return st[off:off + n].reshape(size)
    class U(pickle.Unpickler):  # hanya mengizinkan yang dibutuhkan; kelas lain ditolak
        def find_class(s, m, n):
            if n == "_rebuild_tensor_v2": return tensor
            if n == "OrderedDict": import collections; return collections.OrderedDict
            if n in ("FloatStorage", "HalfStorage"): return n
            raise pickle.UnpicklingError(f"{m}.{n}")
        def persistent_load(s, k): return np.frombuffer(z.read(f"{akar}/data/{k[2]}"), np.float32 if k[1] == "FloatStorage" else np.float16).astype(np.float32)
    d = U(z.open(f"{akar}/data.pkl")).load(); return d.get("params_ema") or d.get("params") or d
a, b, dn, out = muat(sys.argv[1]), muat(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
w = {k: a[k] * dn + b[k] * (1 - dn) for k in a}; N = sorted({int(k.split(".")[1]) for k in w}); nd, ini, x = [], [], "x"
for i in N:
    W = w[f"body.{i}.weight"]
    if W.ndim == 4:
        ini += [nh.from_array(W, f"w{i}"), nh.from_array(w[f"body.{i}.bias"], f"b{i}")]; nd.append(h.make_node("Conv", [x, f"w{i}", f"b{i}"], [f"h{i}"], pads=[1] * 4))
    else:
        ini.append(nh.from_array(W.reshape(-1, 1, 1), f"w{i}")); nd.append(h.make_node("PRelu", [x, f"w{i}"], [f"h{i}"]))
    x = f"h{i}"
ini.append(nh.from_array(np.array([1, 1, 4, 4], np.float32), "sk"))
nd += [h.make_node("DepthToSpace", [x], ["up"], blocksize=4, mode="CRD"), h.make_node("Resize", ["x", "", "sk"], ["nn"], mode="nearest", nearest_mode="floor", coordinate_transformation_mode="asymmetric"), h.make_node("Add", ["up", "nn"], ["y"])]
g = h.make_graph(nd, "g", [h.make_tensor_value_info("x", T.FLOAT, [1, 3, None, None])], [h.make_tensor_value_info("y", T.FLOAT, [1, 3, None, None])], ini)
m = h.make_model(g, opset_imports=[h.make_opsetid("", 17)], ir_version=8); onnx.checker.check_model(m); onnx.save(m, out)
